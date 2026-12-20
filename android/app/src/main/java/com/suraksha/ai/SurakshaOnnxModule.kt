package com.suraksha.ai

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

/**
 * Suraksha AI — React Native Native Bridge for On-Device ONNX Runtime Inference
 * Runs tokenization & transformer ONNX inference off the main/UI thread.
 */
class SurakshaOnnxModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val MODULE_NAME = "SurakshaOnnxModule"
        private val inferenceExecutor = Executors.newSingleThreadExecutor()
    }

    override fun getName(): String = MODULE_NAME

    @ReactMethod
    fun classifyText(text: String, promise: Promise) {
        inferenceExecutor.execute {
            try {
                val res = OnnxScamClassifier.getInstance(reactContext).classify(text)
                val map = Arguments.createMap().apply {
                    putBoolean("success", res.success)
                    putDouble("probability", res.probability)
                    putString("predictedLabel", res.predictedLabel)
                    putDouble("confidenceScore", res.confidenceScore)
                    putDouble("inferenceTimeMs", res.inferenceTimeMs)
                    putString("modelVersion", res.modelVersion)
                    putString("architecture", res.architecture)
                    putString("loadedFrom", res.loadedFrom)
                    if (res.error != null) putString("error", res.error)
                }
                promise.resolve(map)
            } catch (e: Exception) {
                promise.reject("ERR_ONNX_INFERENCE", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getModelStatus(promise: Promise) {
        inferenceExecutor.execute {
            try {
                val st = OnnxScamClassifier.getInstance(reactContext).getModelStatus()
                val langsArr = Arguments.createArray()
                st.supportedLanguages.forEach { langsArr.pushString(it) }

                val map = Arguments.createMap().apply {
                    putBoolean("ready", st.ready)
                    putString("version", st.version)
                    putString("architecture", st.architecture)
                    putString("datasetVersion", st.datasetVersion)
                    putString("trainingDate", st.trainingDate)
                    putArray("supportedLanguages", langsArr)
                    putInt("maxSequenceLength", st.maxSequenceLength)
                    putDouble("threshold", st.threshold)
                    putString("loadedFrom", st.loadedFrom)
                    putString("checksumSha256", st.checksumSha256)
                    if (st.error != null) putString("error", st.error)
                }
                promise.resolve(map)
            } catch (e: Exception) {
                promise.reject("ERR_ONNX_STATUS", e.message, e)
            }
        }
    }
}
