const axios = require('axios');

async function testLogin() {
  try {
    console.log('Fetching dev auth user...');
    const response = await axios.get('http://127.0.0.1:5050/api/auth/user');
    console.log('Auth user response:', response.data);
  } catch (error) {
    console.error('Auth user error:', error.response?.data || error.message);
  }
}

testLogin();
