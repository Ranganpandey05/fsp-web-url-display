const express = require('express');
const path = require('path');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.render('index', { error: null, url: '', encodedUrl: '' });
});

app.post('/browse', (req, res) => {
  let { url } = req.body;

  if (!url) {
    return res.render('index', {
      error: 'Please enter a URL.',
      url: '',
      encodedUrl: ''
    });
  }

  // Add protocol if missing
  if (!/^https?:\/\//i.test(url)) {
    url = 'http://' + url;
  }

  const encodedUrl = encodeURIComponent(url);

  res.render('index', {
    error: null,
    url,
    encodedUrl
  });
});

// Proxy route that fetches the remote page server-side and returns it
app.get('/proxy', async (req, res) => {
  let { url } = req.query;

  if (!url) {
    return res.status(400).send('<h1>Bad Request</h1><p>Missing URL parameter.</p>');
  }

  // Decode in case it was encoded on the client
  try {
    url = decodeURIComponent(url);
  } catch (e) {
    // ignore decode errors and use the raw value
  }

  if (!/^https?:\/\//i.test(url)) {
    url = 'http://' + url;
  }

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to fetch URL. Status: ${response.status}`);
    }

    let body = await response.text();

    // Ensure relative URLs work by injecting a <base> tag
    const baseTag = `<base href="${url}">`;
    if (body.includes('<head')) {
      body = body.replace(/<head[^>]*>/i, match => `${match}\n    ${baseTag}`);
    } else {
      body = `<!DOCTYPE html><html><head>${baseTag}</head><body>${body}</body></html>`;
    }

    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(body);
  } catch (err) {
    res
      .status(502)
      .send(
        '<h1>Unable to load page</h1><p>There was a problem fetching the requested URL. Please check the address and try again.</p>'
      );
  }
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
