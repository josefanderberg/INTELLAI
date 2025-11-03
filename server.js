const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const questionsRouter = require('./api/questions.js');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Logga när routern mountas
console.log('Before mounting /api router');
console.log('Mounting /api router');
app.use('/api', questionsRouter);
console.log('After mounting /api router');

// Testa att endpointen finns
app.get('/api/test', (req, res) => {
    res.json({ status: 'API router is working' });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
