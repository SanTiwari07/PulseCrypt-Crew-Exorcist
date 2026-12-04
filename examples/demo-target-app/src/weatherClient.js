const request = require("request");

function fetchAlertSummary(url, callback) {
  request({ url, json: true, timeout: 4000 }, (err, res, body) => {
    if (err) return callback(err);
    if (res.statusCode !== 200) return callback(new Error(`HTTP ${res.statusCode}`));
    callback(null, body);
  });
}

module.exports = { fetchAlertSummary };
