// Fil: ./api/questions.js

const express = require('express');
const router = express.Router();
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(GEMINI_API_KEY);
const model = "gemini-2.5-flash";

async function generateNewQuestions(previousAnswers = [], batchSize = 10) {
    let prompt;
    const example = `
[
  {
    "title": "Musik och hälsa",
    "text": "Kan musik verkligen påverka vår fysiska hälsa?",
    "difficulty": 5,
    "aiAnswer": "Ja",
    "aiConfidence": 85,
    "explanation": "Forskning visar att musik kan påverka stressnivåer och välmående.",
    "counterArgument": "Vissa studier visar att musikens effekt på fysisk hälsa är marginell och kan vara beroende av individens preferenser.",
    "ultimateSummary": "Musik har visat sig