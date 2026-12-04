// PM2 configuration for running Ale Dental directly on a Linux VPS (without Docker).
// Keep instances: 1 because local JSON stores (private/ and src/data/operations.json)
// and in-memory card-photo QR sessions are single-process.
module.exports = {
  apps: [
    {
      name: "ale-dental",
      script: "node_modules/.bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      cwd: "/var/www/ale-dental",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
      },
    },
  ],
};
