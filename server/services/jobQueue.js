// Real-time asynchronous scan job queue & state tracker

const activeJobs = new Map();

class JobQueue {
  createJob(scanId, type, metadata = {}) {
    const job = {
      scanId,
      type,
      status: 'QUEUED',
      progress: 0,
      currentStep: 'Initializing scan pipeline...',
      metadata,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      error: null,
      result: null,
    };
    activeJobs.set(scanId, job);
    return job;
  }

  updateJob(scanId, updates) {
    if (activeJobs.has(scanId)) {
      const job = activeJobs.get(scanId);
      Object.assign(job, updates, { updatedAt: Date.now() });
      activeJobs.set(scanId, job);
      return job;
    }
    return null;
  }

  getJob(scanId) {
    return activeJobs.get(scanId) || null;
  }

  removeJob(scanId) {
    activeJobs.delete(scanId);
  }
}

const jobQueue = new JobQueue();
module.exports = jobQueue;
