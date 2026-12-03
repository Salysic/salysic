'use strict';
const { createApp } = require('./app');

const port = Number(process.env.PORT || 8000);

createApp().then((app) => {
  app.listen(port, '0.0.0.0', () => {
    console.log('[jiujiu-api] listening on 0.0.0.0:' + port + ' node=' + process.version);
  });
}).catch((err) => {
  console.error('[jiujiu-api] startup failed', err);
  process.exit(1);
});
