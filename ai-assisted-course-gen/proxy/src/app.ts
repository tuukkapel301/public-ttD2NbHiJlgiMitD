import express from 'express';
import axios from 'axios';
import errorHandlerMiddleWare from '../middleware/errorHandler.js';
import cors from 'cors';
import { VLE_API_DOMAIN, VLE_API_KEY } from './utils/config.js';
import { BadRequest } from '../errors/index.js';
import { StatusCodes } from 'http-status-codes';

const apiDomain = VLE_API_DOMAIN || ""

const app = express();

app.use(express.json())
app.use(cors());

app.post('/v1/chat/completions', async (req, res) => {
    const response = await axios.post(
      apiDomain,
      {
        model: 'gpt-oss:120b',
        messages: req.body.messages,  // Siirretään kaikki viestit proxyn kautta
      },
      {
        headers: {
          Authorization: `Bearer VLE_API_KEY`,  // API-avain headerissa
        },
      }
    );

    res.json(response.data);  // Palautetaan GPT-OSS-120B:n vastaus takaisin
});

app.use(errorHandlerMiddleWare);

export default app