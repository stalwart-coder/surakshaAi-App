package com.suraksha.ai

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStream
import java.io.InputStreamReader
import java.nio.LongBuffer
import java.security.MessageDigest
import java.text.Normalizer
import java.util.Locale
import kotlin.math.exp
import kotlin.math.max

/**
 * Suraksha AI — On-Device ONNX Runtime Classifier + Multilingual WordPiece Tokenizer
 *
 * Loads quantized INT8 SurakshaMiniTransformer (or drop-in Colab-exported MuRIL ONNX)
 * cleanly from filesDir (OTA verified) or APK assets/models/suraksha_offline_v1/.
 * Executes purely on CPU via Microsoft ONNX Runtime Mobile with zero network dependency.
 */
class OnnxScamClassifier private constructor(private val appContext: Context) {

    data class InferenceResult(
        val success: Boolean,
        val probability: Double,
        val predictedLabel: String, // "SCAM" | "LEGITIMATE" | "UNCERTAIN"
        val confidenceScore: Double,
        val inferenceTimeMs: Double,
        val modelVersion: String,
        val architecture: String,
        val loadedFrom: String,
        val error: String? = null
    )

    data class ModelStatus(
        val ready: Boolean,
        val version: String,
        val architecture: String,
        val datasetVersion: String,
        val trainingDate: String,
        val supportedLanguages: List<String>,
        val maxSequenceLength: Int,
        val threshold: Double,
        val loadedFrom: String,
        val checksumSha256: String,
        val error: String?
    )

    companion object {
        private const val TAG = "OnnxScamClassifier"
        private const val ASSET_MODEL_DIR = "models/suraksha_offline_v1"
        private const val OTA_DIR_NAME = "models/suraksha_offline_v1_ota"

        @Volatile
        private var instance: OnnxScamClassifier? = null

        fun getInstance(context: Context): OnnxScamClassifier {
            return instance ?: synchronized(this) {
                instance ?: OnnxScamClassifier(context.applicationContext).also { instance = it }
            }
        }

        private val PUNCT_SPLIT_REGEX = Regex("([!\"#\$%&'()*+,\\-./:;<=>?@\\[\\\\\\]^_`{|}~₹])")
        private val WHITESPACE_REGEX = Regex("\\s+")
    }

    private var ortEnv: OrtEnvironment? = null
    private var ortSession: OrtSession? = null
    private var vocab: Map<String, Int> = emptyMap()
    private var maxSeqLen: Int = 80
    private var optimalThreshold: Double = 0.41
    private var uncertainLow: Double = 0.29
    private var scamHigh: Double = 0.75
    private var modelVersion: String = "Suraksha Offline Model v1.0"
    private var architecture: String = "SurakshaMiniTransformer-INT8-Quantized"
    private var datasetVersion: String = ""
    private var trainingDate: String = ""
    private var supportedLanguages: List<String> = emptyList()
    private var checksumSha256: String = ""
    private var loadedFrom: String = "uninitialized"
    private var loadError: String? = null
    private var isInitialized: Boolean = false
    private var hasTokenTypeIdsInput: Boolean = false

    @Synchronized
    fun ensureInitialized(): Boolean {
        if (isInitialized && ortSession != null) return true
        val t0 = System.nanoTime()
        try {
            val otaDir = File(appContext.filesDir, OTA_DIR_NAME)
            val otaOnnx = File(otaDir, "model.quant.onnx")
            val useOta = otaOnnx.exists() && File(otaDir, "vocab.txt").exists()

            val onnxBytes: ByteArray
            if (useOta) {
                loadedFrom = "ota_files_dir"
                onnxBytes = otaOnnx.readBytes()
                vocab = loadVocabStream(File(otaDir, "vocab.txt").inputStream())
                loadConfigAndMetadata(
                    configStr = File(otaDir, "config.json").takeIf { it.exists() }?.readText(),
                    labelsStr = File(otaDir, "labels.json").takeIf { it.exists() }?.readText(),
                    metaStr = File(otaDir, "model_metadata.json").takeIf { it.exists() }?.readText()
                )
            } else {
                loadedFrom = "apk_assets"
                onnxBytes = openAssetBytes("$ASSET_MODEL_DIR/model.quant.onnx")
                vocab = appContext.assets.open("$ASSET_MODEL_DIR/vocab.txt").use { loadVocabStream(it) }
                loadConfigAndMetadata(
                    configStr = readAssetText("$ASSET_MODEL_DIR/config.json"),
                    labelsStr = readAssetText("$ASSET_MODEL_DIR/labels.json"),
                    metaStr = readAssetText("$ASSET_MODEL_DIR/model_metadata.json")
                )
            }

            checksumSha256 = sha256Hex(onnxBytes)
            val env = OrtEnvironment.getEnvironment()
            val opts = OrtSession.SessionOptions().apply {
                setIntraOpNumThreads(2)
                setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
            }
            val session = env.createSession(onnxBytes, opts)
            hasTokenTypeIdsInput = session.inputNames.contains("token_type_ids")

            ortEnv = env
            ortSession = session
            loadError = null
            isInitialized = true
            val initMs = (System.nanoTime() - t0) / 1_000_000.0
            Log.i(TAG, "✓ Loaded $modelVersion ($architecture) from $loadedFrom in ${"%.1f".format(initMs)}ms")
            return true
        } catch (e: Exception) {
            loadError = e.message ?: "Failed to initialize ONNX Runtime model"
            isInitialized = false
            Log.e(TAG, "Failed to initialize OnnxScamClassifier", e)
            return false
        }
    }

    private fun openAssetBytes(assetPath: String): ByteArray {
        return appContext.assets.open(assetPath).use { it.readBytes() }
    }

    private fun readAssetText(assetPath: String): String? {
        return try {
            appContext.assets.open(assetPath).bufferedReader().use { it.readText() }
        } catch (_: Exception) {
            null
        }
    }

    private fun loadVocabStream(stream: InputStream): Map<String, Int> {
        val map = HashMap<String, Int>(12000)
        BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).useLines { lines ->
            var idx = 0
            for (line in lines) {
                val tok = line.trimEnd('\r', '\n')
                if (tok.isNotEmpty()) {
                    map[tok] = idx++
                }
            }
        }
        return map
    }

    private fun loadConfigAndMetadata(configStr: String?, labelsStr: String?, metaStr: String?) {
        if (configStr != null) {
            val cfg = JSONObject(configStr)
            maxSeqLen = cfg.optInt("max_position_embeddings", 80)
            optimalThreshold = cfg.optDouble("optimal_threshold", 0.41)
        }
        if (labelsStr != null) {
            val lbl = JSONObject(labelsStr)
            val th = lbl.optJSONObject("thresholds")
            if (th != null) {
                scamHigh = th.optDouble("scam_high", 0.75)
                uncertainLow = th.optDouble("uncertain_low", 0.29)
                optimalThreshold = th.optDouble("scam_decision", optimalThreshold)
            }
        }
        if (metaStr != null) {
            val meta = JSONObject(metaStr)
            modelVersion = meta.optString("model_name", modelVersion)
            architecture = meta.optString("architecture", architecture)
            datasetVersion = meta.optString("dataset_version", "")
            trainingDate = meta.optString("training_date", "")
            val langsJson = meta.optJSONArray("supported_languages") ?: JSONArray()
            val list = mutableListOf<String>()
            for (i in 0 until langsJson.length()) {
                list.add(langsJson.optString(i))
            }
            supportedLanguages = list
        }
    }

    /**
     * Tokenizes input text using the exact NFKC + punctuation-split + greedy longest-match
     * Multilingual WordPiece algorithm used during Python training.
     */
    fun tokenize(text: String): Pair<LongArray, LongArray> {
        val padId = (vocab["[PAD]"] ?: 0).toLong()
        val unkId = (vocab["[UNK]"] ?: 1).toLong()
        val clsId = (vocab["[CLS]"] ?: 2).toLong()
        val sepId = (vocab["[SEP]"] ?: 3).toLong()

        val normalized = Normalizer.normalize(text, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
        val spaced = PUNCT_SPLIT_REGEX.replace(normalized, " $1 ")
        val words = spaced.trim().split(WHITESPACE_REGEX).filter { it.isNotEmpty() }

        val ids = LongArray(maxSeqLen) { padId }
        val mask = LongArray(maxSeqLen) { 0L }
        val collected = ArrayList<Long>(maxSeqLen)
        collected.add(clsId)

        for (word in words) {
            val direct = vocab[word]
            if (direct != null) {
                collected.add(direct.toLong())
            } else if (word.length > 40) {
                collected.add(unkId)
            } else {
                var start = 0
                val subIds = ArrayList<Long>()
                var failed = false
                while (start < word.length) {
                    var end = word.length
                    var found: Int? = null
                    while (start < end) {
                        val sub = if (start == 0) word.substring(start, end) else "##${word.substring(start, end)}"
                        val v = vocab[sub]
                        if (v != null) {
                            found = v
                            break
                        }
                        end--
                    }
                    if (found == null) {
                        failed = true
                        break
                    }
                    subIds.add(found.toLong())
                    start = end
                }
                if (failed) collected.add(unkId) else collected.addAll(subIds)
            }
            if (collected.size >= maxSeqLen - 1) break
        }

        val usable = minOf(collected.size, maxSeqLen - 1)
        for (i in 0 until usable) {
            ids[i] = collected[i]
            mask[i] = 1L
        }
        ids[usable] = sepId
        mask[usable] = 1L
        return ids to mask
    }

    fun classify(text: String): InferenceResult {
        if (!ensureInitialized() || ortEnv == null || ortSession == null) {
            return InferenceResult(
                success = false,
                probability = 0.0,
                predictedLabel = "UNCERTAIN",
                confidenceScore = 0.0,
                inferenceTimeMs = 0.0,
                modelVersion = modelVersion,
                architecture = architecture,
                loadedFrom = loadedFrom,
                error = loadError ?: "ONNX session unavailable"
            )
        }

        val t0 = System.nanoTime()
        var idsTensor: OnnxTensor? = null
        var maskTensor: OnnxTensor? = null
        var typeTensor: OnnxTensor? = null

        return try {
            val env = ortEnv!!
            val session = ortSession!!
            val (ids, mask) = tokenize(text)
            val shape = longArrayOf(1L, maxSeqLen.toLong())

            idsTensor = OnnxTensor.createTensor(env, LongBuffer.wrap(ids), shape)
            maskTensor = OnnxTensor.createTensor(env, LongBuffer.wrap(mask), shape)

            val inputs = HashMap<String, OnnxTensor>(3)
            inputs["input_ids"] = idsTensor
            inputs["attention_mask"] = maskTensor
            if (hasTokenTypeIdsInput) {
                typeTensor = OnnxTensor.createTensor(env, LongBuffer.wrap(LongArray(maxSeqLen) { 0L }), shape)
                inputs["token_type_ids"] = typeTensor
            }

            session.run(inputs).use { results ->
                @Suppress("UNCHECKED_CAST")
                val logitsBatch = results[0].value as Array<FloatArray>
                val logits = logitsBatch[0]
                val maxLogit = max(logits[0].toDouble(), logits[1].toDouble())
                val e0 = exp(logits[0].toDouble() - maxLogit)
                val e1 = exp(logits[1].toDouble() - maxLogit)
                val scamProb = e1 / (e0 + e1)

                val predLabel = when {
                    scamProb >= optimalThreshold -> "SCAM"
                    scamProb >= uncertainLow -> "UNCERTAIN"
                    else -> "LEGITIMATE"
                }

                val elapsedMs = (System.nanoTime() - t0) / 1_000_000.0
                InferenceResult(
                    success = true,
                    probability = scamProb,
                    predictedLabel = predLabel,
                    confidenceScore = scamProb * 100.0,
                    inferenceTimeMs = elapsedMs,
                    modelVersion = modelVersion,
                    architecture = architecture,
                    loadedFrom = loadedFrom,
                    error = null
                )
            }
        } catch (e: Exception) {
            val elapsedMs = (System.nanoTime() - t0) / 1_000_000.0
            Log.e(TAG, "ONNX inference error", e)
            InferenceResult(
                success = false,
                probability = 0.0,
                predictedLabel = "UNCERTAIN",
                confidenceScore = 0.0,
                inferenceTimeMs = elapsedMs,
                modelVersion = modelVersion,
                architecture = architecture,
                loadedFrom = loadedFrom,
                error = e.message ?: "Inference failed"
            )
        } finally {
            try { idsTensor?.close() } catch (_: Exception) {}
            try { maskTensor?.close() } catch (_: Exception) {}
            try { typeTensor?.close() } catch (_: Exception) {}
        }
    }

    fun getModelStatus(): ModelStatus {
        ensureInitialized()
        return ModelStatus(
            ready = isInitialized,
            version = modelVersion,
            architecture = architecture,
            datasetVersion = datasetVersion,
            trainingDate = trainingDate,
            supportedLanguages = supportedLanguages,
            maxSequenceLength = maxSeqLen,
            threshold = optimalThreshold,
            loadedFrom = loadedFrom,
            checksumSha256 = checksumSha256,
            error = loadError
        )
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val md = MessageDigest.getInstance("SHA-256")
        return md.digest(bytes).joinToString("") { "%02x".format(it) }
    }
}
