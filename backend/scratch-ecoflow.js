const crypto = require('crypto');
const axios = require('axios');
const { accessKey, secretKey } = require('../config/settings.json').ecoflow;

const url = 'https://api-e.ecoflow.com/iot-open/sign/device/list';

const nonce = crypto.randomBytes(16).toString('hex');
const timestamp = Date.now().toString();

// The signature for GET without params is just accessKey, nonce, timestamp
// If there are query parameters, they must be sorted alphabetically. But for device/list there are none.
const signString = `accessKey=${accessKey}&nonce=${nonce}&timestamp=${timestamp}`;
const signature = crypto.createHmac('sha256', secretKey).update(signString).digest('hex');

axios.get(url, {
    headers: {
        'accessKey': accessKey,
        'nonce': nonce,
        'timestamp': timestamp,
        'sign': signature
    }
}).then(res => {
    console.log(JSON.stringify(res.data, null, 2));
}).catch(err => {
    console.error(err.response ? err.response.data : err.message);
});
