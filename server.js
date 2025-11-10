import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ChatGPT API를 호출하는 엔드포인트
app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: 'API key not configured' });
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: messages,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('OpenAI API Error:', error);
      return res.status(response.status).json({ error: 'Failed to get response from ChatGPT' });
    }

    const data = await response.json();
    res.json({ message: data.choices[0].message.content });
  } catch (error) {
    console.error('Server Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Google Form 제출을 위한 프록시 엔드포인트
app.post('/api/submit-form', async (req, res) => {
  try {
    const { data, mode, formUrl, entryPoint } = req.body;

    if (!formUrl || !entryPoint) {
      return res.status(400).json({ error: 'Form URL and entry point are required' });
    }

    // Google Form에 제출
    const formData = new URLSearchParams();
    formData.append(entryPoint, data);

    console.log('Submitting to Google Form:', formUrl);
    console.log('Entry point:', entryPoint);
    console.log('Data length:', data.length);

    const response = await fetch(formUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: formData.toString(),
      redirect: 'manual'
    });

    console.log('Google Form response status:', response.status);

    // Google Form은 일반적으로 200 (성공) 또는 302 (리다이렉트)를 반환합니다
    // 302는 성공적으로 제출되었음을 의미합니다
    if (response.status === 200 || response.status === 302 || response.status === 0) {
      res.json({ success: true, message: 'Form submitted successfully' });
    } else {
      const responseText = await response.text().catch(() => 'Unable to read response');
      console.error('Form submission failed:', response.status, responseText.substring(0, 200));
      res.status(200).json({ 
        success: false, 
        error: `Form submission may have failed. Status: ${response.status}`,
        message: 'Please check if the form URL and entry point are correct.'
      });
    }
  } catch (error) {
    console.error('Form submission error:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Make sure to set OPENAI_API_KEY in your .env file`);
});

