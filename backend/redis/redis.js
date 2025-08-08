const redis = require('redis');

let redisClient;

const connectRedis = async () => {
  try {
    redisClient = redis.createClient({
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    });

    await redisClient.connect();
    console.log('Redis connected');
  } catch (error) {
    console.error('Redis connection error:', error);
    throw error;
  }
};

// Cache job filters
const cacheJobFilter = async (userId, query, data) => {
  const key = `user:${userId}:jobs:filter:${query}`;
  await redisClient.setEx(key, 60, JSON.stringify(data));
};

const getCachedJobFilter = async (userId, query) => {
  const key = `user:${userId}:jobs:filter:${query}`;
  const cached = await redisClient.get(key);
  return cached ? JSON.parse(cached) : null;
};

// Rate limiting
const checkRateLimit = async (userId) => {
  const key = `ratelimit:user:${userId}`;
  const count = await redisClient.get(key);
  
  if (count && parseInt(count) >= 3) {
    return false; // Rate limit exceeded
  }
  
  await redisClient.incr(key);
  await redisClient.expire(key, 60); // 1 minute expiry
  return true;
};

// Reminder system
const setReminder = async (userId, jobId, deadline) => {
  const key = `reminder:${userId}:${jobId}`;
  const ttl = Math.floor((new Date(deadline) - new Date()) / 1000);
  
  if (ttl > 0) {
    await redisClient.setEx(key, ttl, JSON.stringify({
      userId,
      jobId,
      deadline,
      message: 'Job application deadline approaching!'
    }));
    
    // In a real app, you'd set up a background job to handle expired reminders
    setTimeout(async () => {
      const reminderData = await redisClient.get(key);
      if (reminderData) {
        console.log(`Reminder: ${JSON.parse(reminderData).message} for job ${jobId}`);
      }
    }, ttl * 1000);
  }
};

module.exports = {
  connectRedis,
  redisClient,
  cacheJobFilter,
  getCachedJobFilter,
  checkRateLimit,
  setReminder
};