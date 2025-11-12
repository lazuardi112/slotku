const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');

const app = express();
const port = 5001;

// Serve static files from the root directory
app.use(express.static(path.join(__dirname, '')));

// Serve admin static files
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// Middleware
app.use(bodyParser.json());

// Database setup
const db = new sqlite3.Database('database.db');

// Create users table if it doesn't exist
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT UNIQUE,
      coins INTEGER,
      rtp INTEGER DEFAULT 100
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `);

  db.get('SELECT * FROM settings WHERE key = ?', ['globalRtp'], (err, row) => {
    if (!row) {
      db.run('INSERT INTO settings (key, value) VALUES (?, ?)', ['globalRtp', '100']);
    }
  });
});

// API routes
app.get('/api/user/:deviceId', (req, res) => {
  const deviceId = req.params.deviceId;
  db.get('SELECT * FROM users WHERE deviceId = ?', [deviceId], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (row) {
      res.json(row);
    } else {
      // Create a new user with default values
      const initialCoins = 10000;
      db.run('INSERT INTO users (deviceId, coins) VALUES (?, ?)', [deviceId, initialCoins], function (err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        console.log(`New user created with deviceId: ${deviceId}`);
        res.json({ id: this.lastID, deviceId, coins: initialCoins, rtp: 100 });
      });
    }
  });
});

app.post('/api/user', (req, res) => {
  const { deviceId, coins } = req.body;
  db.run('UPDATE users SET coins = ? WHERE deviceId = ?', [coins, deviceId], (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true });
  });
});

// Admin routes
app.post('/admin/login', (req, res) => {
    const { username, password } = req.body;
    if (username === 'admin' && password === 'admin123') {
        res.json({ success: true });
    } else {
        res.json({ success: false });
    }
});

app.get('/admin/users', (req, res) => {
    db.all('SELECT * FROM users', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

app.put('/admin/user/:id', (req, res) => {
    const { id } = req.params;
    const { coins, rtp } = req.body;
    db.run('UPDATE users SET coins = ?, rtp = ? WHERE id = ?', [coins, rtp, id], (err) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

app.get('/admin/rtp', (req, res) => {
    db.get('SELECT * FROM settings WHERE key = ?', ['globalRtp'], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ rtp: row.value });
    });
});

app.put('/admin/rtp', (req, res) => {
    const { rtp } = req.body;
    db.run('UPDATE settings SET value = ? WHERE key = ?', [rtp, 'globalRtp'], (err) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

const PAYTABLE_VALUES = [ [0,0,5,20,100], [0,0,5,20,100], [0,0,5,20,100], [0,0,10,30,150], [0,0,20,50,200], [0,0,25,70,300], [0,0,25,100,500] ];
const NUM_REELS = 5;
const NUM_ROWS = 3;
const NUM_SYMBOLS = 10;
const WILD_SYMBOL = 7;
const BONUS_SYMBOL = 9;
const FREESPIN_SYMBOL = 8;
let s_aSymbolWin = [];
let s_aPaylineCombo = [];

function _initSymbolWin(){
    s_aSymbolWin = new Array();
    for(var i=0;i<PAYTABLE_VALUES.length;i++){
        s_aSymbolWin[i] = new Array();
        for(var j=0;j<PAYTABLE_VALUES[i].length;j++){
             s_aSymbolWin[i][j] = PAYTABLE_VALUES[i][j];
        }
    }

    for(var k=PAYTABLE_VALUES.length;k<NUM_SYMBOLS;k++){
        s_aSymbolWin[k] = [0,0,0,0,0];
    }
};

function _initPaylines(){
    s_aPaylineCombo[0] = [{row:1,col:0},{row:1,col:1},{row:1,col:2},{row:1,col:3},{row:1,col:4}];
    s_aPaylineCombo[1] = [{row:0,col:0},{row:0,col:1},{row:0,col:2},{row:0,col:3},{row:0,col:4}];
    s_aPaylineCombo[2] = [{row:2,col:0},{row:2,col:1},{row:2,col:2},{row:2,col:3},{row:2,col:4}];
    s_aPaylineCombo[3] = [{row:0,col:0},{row:1,col:1},{row:2,col:2},{row:1,col:3},{row:0,col:4}];
    s_aPaylineCombo[4] = [{row:2,col:0},{row:1,col:1},{row:0,col:2},{row:1,col:3},{row:2,col:4}];
    s_aPaylineCombo[5] = [{row:1,col:0},{row:0,col:1},{row:0,col:2},{row:0,col:3},{row:1,col:4}];
    s_aPaylineCombo[6] = [{row:1,col:0},{row:2,col:1},{row:2,col:2},{row:2,col:3},{row:1,col:4}];
    s_aPaylineCombo[7] = [{row:0,col:0},{row:0,col:1},{row:1,col:2},{row:2,col:3},{row:2,col:4}];
    s_aPaylineCombo[8] = [{row:2,col:0},{row:2,col:1},{row:1,col:2},{row:0,col:3},{row:0,col:4}];
    s_aPaylineCombo[9] = [{row:1,col:0},{row:2,col:1},{row:1,col:2},{row:0,col:3},{row:1,col:4}];
    s_aPaylineCombo[10] = [{row:1,col:0},{row:0,col:1},{row:1,col:2},{row:2,col:3},{row:1,col:4}];
    s_aPaylineCombo[11] = [{row:0,col:0},{row:1,col:1},{row:1,col:2},{row:1,col:3},{row:0,col:4}];
    s_aPaylineCombo[12] = [{row:2,col:0},{row:1,col:1},{row:1,col:2},{row:1,col:3},{row:2,col:4}];
    s_aPaylineCombo[13] = [{row:0,col:0},{row:1,col:1},{row:0,col:2},{row:1,col:3},{row:0,col:4}];
    s_aPaylineCombo[14] = [{row:2,col:0},{row:1,col:1},{row:2,col:2},{row:1,col:3},{row:2,col:4}];
    s_aPaylineCombo[15] = [{row:1,col:0},{row:1,col:1},{row:0,col:2},{row:1,col:3},{row:1,col:4}];
    s_aPaylineCombo[16] = [{row:1,col:0},{row:1,col:1},{row:2,col:2},{row:1,col:3},{row:1,col:4}];
    s_aPaylineCombo[17] = [{row:0,col:0},{row:0,col:1},{row:2,col:2},{row:0,col:3},{row:0,col:4}];
    s_aPaylineCombo[18] = [{row:2,col:0},{row:2,col:1},{row:0,col:2},{row:2,col:3},{row:2,col:4}];
    s_aPaylineCombo[19] = [{row:0,col:0},{row:2,col:1},{row:2,col:2},{row:2,col:3},{row:0,col:4}];
};

function handleSpin(user, bet, lines, rtp) {
    const rand = Math.random() * 100;

    if (rand < rtp) {
        // Win
        const { pattern, win_lines, tot_win } = generateWinningPattern(bet, lines);
        return {
            win: true,
            pattern,
            win_lines,
            tot_win,
        };
    } else {
        // Lose
        const pattern = generateLosingPattern();
        return {
            win: false,
            pattern,
            win_lines: [],
            tot_win: 0,
        };
    }
}

function generateWinningPattern(bet, lines) {
    // This is a placeholder for the actual winning pattern generation logic.
    // It should return a pattern and the win amount.
    const pattern = [[7,7,7,1,2],[3,4,5,6,7],[8,9,1,2,3]];
    const win_lines = [{line:1,amount:100,num_win:3,value:7,list:[{row:0,col:0},{row:0,col:1},{row:0,col:2}]}];
    const tot_win = 100 * bet;
    return { pattern, win_lines, tot_win };
}

function generateLosingPattern() {
    var aFirstCol = new Array();
    for(var i=0;i<NUM_ROWS;i++){
        do{
            var iRandIndex = Math.floor(Math.random()* (s_aSymbolWin.length));
        }while(s_aSymbolWin[iRandIndex] === BONUS_SYMBOL || s_aSymbolWin[iRandIndex] === FREESPIN_SYMBOL || s_aSymbolWin[iRandIndex] === WILD_SYMBOL);

        var iRandSymbol = iRandIndex;
        aFirstCol[i] = iRandSymbol;
    }

    var iNumBonus = 0;
    var iNumFreeSpins = 0;
    let _aFinalSymbols = new Array();
    for(var i=0;i<NUM_ROWS;i++){
        _aFinalSymbols[i] = new Array();
        for(var j=0;j<NUM_REELS;j++){
            if(j == 0){
                _aFinalSymbols[i][j] = aFirstCol[i];
            }else{
                do{
                    iRandIndex =  Math.floor(Math.random()*s_aSymbolWin.length);
                    iRandSymbol = iRandIndex;
                }while(aFirstCol[0] === iRandSymbol || aFirstCol[1] === iRandSymbol || aFirstCol[2] === iRandSymbol ||
                        (iRandSymbol === BONUS_SYMBOL && iNumBonus===2) || (iRandSymbol === FREESPIN_SYMBOL && iNumFreeSpins === 2) ||  iRandSymbol === WILD_SYMBOL);

                _aFinalSymbols[i][j] = iRandSymbol;
                if(iRandSymbol === BONUS_SYMBOL){
                    iNumBonus++;
                }else if(iRandSymbol === FREESPIN_SYMBOL){
                    iNumFreeSpins++;
                }
            }
        }
    }

    return _aFinalSymbols;
};

function _init() {
    _initSymbolWin();
    _initPaylines();
}

_init();

app.post('/api/spin', (req, res) => {
    const { deviceId, bet, lines } = req.body;

    db.get('SELECT * FROM users WHERE deviceId = ?', [deviceId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        db.get('SELECT * FROM settings WHERE key = ?', ['globalRtp'], (err, globalRtpSetting) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }

            const globalRtp = parseInt(globalRtpSetting.value);
            const userRtp = user.rtp;

            const rtp = userRtp !== 100 ? userRtp : globalRtp;

            const spinResult = handleSpin(user, bet, lines, rtp);

            const newCoins = user.coins - (bet * lines) + spinResult.tot_win;

            db.run('UPDATE users SET coins = ? WHERE deviceId = ?', [newCoins, deviceId], (err) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }

                res.json({
                    res: true,
                    win: spinResult.win,
                    pattern: spinResult.pattern,
                    win_lines: spinResult.win_lines,
                    money: newCoins,
                    tot_win: spinResult.tot_win,
                    freespin: false,
                    num_freespin: 0,
                    bonus: false,
                    bonus_prize: -1
                });
            });
        });
    });
});


// Start the server
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
