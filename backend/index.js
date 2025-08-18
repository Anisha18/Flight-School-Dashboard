const express = require('express');
const app = express();
const PORT = 3001;
app.use(express.json());
app.get('/', (req, res) => {
  res.send('Hello from Node.js backend!');
});
app.post('/api/data', (req, res) => {
  res.json({ received: req.body });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
