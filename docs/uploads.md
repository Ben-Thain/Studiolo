# Uploads

Unconfirmed draft objects (for example when the browser tab closes mid-upload) are removed by the daily `/api/cron/cleanup` job once they are older than one hour and have no matching `assets` row.