
//backend/sync-calendar.pm2.config.cjs

module.exports = {
  apps: [
    {
      name: 'calendar-sync',
      script: './sync-calendar.worker.js',
      exec_mode: 'fork',
      instances: 1,
      env: { NODE_ENV: 'production' }
    }
  ]
}
