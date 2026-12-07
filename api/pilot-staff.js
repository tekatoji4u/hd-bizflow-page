// HD Pilot – trả dữ liệu nội bộ khi đúng mã nhân viên.
// Mã và dữ liệu nằm trong biến môi trường Vercel, không nằm trong repo:
//   HD_PILOT_STAFF_CODE  – mã nhân viên
//   HD_PILOT_INTERNAL    – JSON { "notes": [ { "keys": [...], "title": "...", "bullets": [...] } ] }
const crypto = require('crypto');

function same(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  const expected = process.env.HD_PILOT_STAFF_CODE;
  if (!expected) { res.statusCode = 503; return res.end(); }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const code = body && typeof body.code === 'string' ? body.code.trim() : '';

  if (!code || !same(code, expected)) {
    await new Promise((r) => setTimeout(r, 800));
    res.statusCode = 401; return res.end();
  }
  let data = { notes: [] };
  try { data = JSON.parse(process.env.HD_PILOT_INTERNAL || '{"notes":[]}'); } catch (e) {}
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
};
