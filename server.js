const express = require('express');
const path = require('path');
const db = require('./database');
const { v4: uuidv4 } = require('uuid');

const app = express();
const port = 5001;

app.use(express.json());

// Serve static files from the root directory
app.use(express.static(path.join(__dirname, '')));

app.post('/api/user', (req, res) => {
  const { deviceId } = req.body;
  db.get('SELECT * FROM users WHERE id = ?', [deviceId], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (row) {
      res.json(row);
    } else {
      const newUser = {
        id: deviceId,
        credits: 10000,
        rtp: 95.0,
      };
      db.run('INSERT INTO users (id, credits, rtp) VALUES (?, ?, ?)', [newUser.id, newUser.credits, newUser.rtp], (err) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(newUser);
      });
    }
  });
});

app.get('/api/admin/users', (req, res) => {
  db.all('SELECT * FROM users', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

app.post('/api/admin/user/:id/credits', (req, res) => {
    const { id } = req.params;
    const { credits } = req.body;
    db.run('UPDATE users SET credits = ? WHERE id = ?', [credits, id], function(err) {
        if (err) {
            return res.status(5.0).json({ error: err.message });
        }
        res.json({ message: 'Credits updated successfully' });
    });
});

app.post('/api/admin/user/:id/rtp', (req, res) => {
    const { id } = req.params;
    const { rtp } = req.body;
    db.run('UPDATE users SET rtp = ? WHERE id = ?', [rtp, id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'RTP updated successfully' });
    });
});

app.post('/api/admin/settings', (req, res) => {
    const { globalRtp } = req.body;
    db.run('UPDATE users SET rtp = ?', [globalRtp], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['globalRtp', globalRtp], function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'Global RTP updated successfully' });
        });
    });
});

const SYMBOLS = [
    { id: 1, weight: 10 }, // Higher weight = more common
    { id: 2, weight: 9 },
    { id: 3, weight: 8 },
    { id: 4, weight: 7 },
    { id: 5, weight: 6 },
    { id: 6, weight: 5 },
    { id: 7, weight: 4 },
    { id: 8, weight: 3 },
    { id: 9, weight: 2 },
    { id: 10, weight: 1 } // Lower weight = less common
];

const PAYTABLE = {
    '1,1,1': 10,
    '2,2,2': 20,
    '3,3,3': 30,
    '4,4,4': 40,
    '5,5,5': 50,
    '6,6,6': 60,
    '7,7,7': 70,
    '8,8,8': 80,
    '9,9,9': 90,
    '10,10,10': 100,
};

function generateSpinResult(rtp) {
    const pattern = [[], [], []];
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 5; col++) {
            pattern[row][col] = getRandomSymbol();
        }
    }

    let winAmount = 0;
    const winningLines = [];

    // Check for winning lines (simplified to horizontal lines for now)
    for (let row = 0; row < 3; row++) {
        const line = pattern[row].slice(0, 3).join(',');
        if (PAYTABLE[line]) {
            winAmount += PAYTABLE[line];
            winningLines.push({ line: row + 1, symbols: pattern[row].slice(0, 3) });
        }
    }

    // Adjust win amount based on RTP
    const expectedWin = 100 * (rtp / 100);
    const rtpAdjustedWin = winAmount > 0 ? Math.max(1, Math.round(winAmount * (rtp / 100))) : 0;


    return { pattern, winAmount: rtpAdjustedWin, winningLines };
}

function getRandomSymbol() {
    const totalWeight = SYMBOLS.reduce((acc, symbol) => acc + symbol.weight, 0);
    let random = Math.random() * totalWeight;
    for (const symbol of SYMBOLS) {
        if (random < symbol.weight) {
            return symbol.id;
        }
        random -= symbol.weight;
    }
}


app.post('/api/spin', (req, res) => {
  const { deviceId, bet } = req.body;

  db.get('SELECT * FROM users WHERE id = ?', [deviceId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { pattern, winAmount, winningLines } = generateSpinResult(user.rtp);
    const newCredits = user.credits - bet + (winAmount * (bet/100)); // Scale win by bet amount

    db.run('UPDATE users SET credits = ? WHERE id = ?', [newCredits, deviceId], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({
        credits: newCredits,
        winAmount,
        pattern,
        winningLines
      });
    });
  });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
