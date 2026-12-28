// Loaded before `next start`. Node drops any request that takes over 5 minutes, which would cut off a full game sent over a slow connection.
import http from "node:http";

const make = http.createServer;
http.createServer = (...args) => {
  const server = make(...args);
  server.requestTimeout = (Number(process.env.UPLOAD_TIMEOUT_MINUTES) || 120) * 60_000;
  return server;
};
