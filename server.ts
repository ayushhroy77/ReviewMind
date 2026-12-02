import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { runAspectSentimentPipeline } from './src/server/aspectSentimentEngine.ts';
import { runCompetitorPipeline } from './src/server/competitorEngine.ts';
import { runDescriptionPipeline } from './src/server/descriptionEngine.ts';
import { runFinalIntelligencePipeline } from './src/server/finalIntelligenceEngine.ts';
import { runReviewIntegrityPipeline } from './src/server/reviewIntegrityEngine.ts';
import { runReviewMindPipeline } from './src/server/reviewMindEngine.ts';
import { validateReviewCsv } from './src/shared/csvValidator.ts';
import type { AggregatedAnalysisInput, CompetitorComparisonRow } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function formatGeminiApiError(error: unknown): { status: number; userMessage: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('403')
  ) {
    return {
      status: 403,
      userMessage:
        'Gemini API authentication failed. Please verify your API key in the Settings > Secrets panel.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      userMessage:
        'Gemini API rate limit or quota reached. Please wait a moment and retry, or check your API key tier in Settings > Secrets.',
    };
  }
  return { status: 500, userMessage: rawMessage };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

  // Deterministic dataset validation endpoint
  app.post('/api/ingestion/validate', (req, res) => {
    try {
      const csvContent = typeof req.body?.csvContent === 'string' ? req.body.csvContent : '';
      const result = validateReviewCsv(csvContent);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse CSV dataset.';
      res.status(400).json({ error: message });
    }
  });

  // Full 4-task ReviewMind Ingestion Engine endpoint — returns the strict JSON output schema directly
  app.post('/api/ingestion/run', async (req, res) => {
    try {
      const csvContent = typeof req.body?.csvContent === 'string' ? req.body.csvContent : '';
      const reviewText = typeof req.body?.reviewText === 'string' ? req.body.reviewText : '';

      if (!reviewText.trim()) {
        res.status(400).json({ error: 'Please provide a review text to classify.' });
        return;
      }

      const output = await runReviewMindPipeline({
        csvContent,
        reviewText,
      });

      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Ingestion Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  // Full 4-task ReviewMind Aspect Sentiment Engine endpoint — returns the strict Aspect JSON schema directly
  app.post('/api/aspect-sentiment/run', async (req, res) => {
    try {
      const reviewText = typeof req.body?.reviewText === 'string' ? req.body.reviewText : '';

      if (!reviewText.trim()) {
        res.status(400).json({ error: 'Please provide a review text to extract aspects from.' });
        return;
      }

      const output = await runAspectSentimentPipeline(reviewText);
      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Aspect Sentiment Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  // Full 4-task ReviewMind Review Integrity Engine endpoint — returns the strict Integrity JSON schema directly
  app.post('/api/review-integrity/run', async (req, res) => {
    try {
      const reviewText = typeof req.body?.reviewText === 'string' ? req.body.reviewText : '';
      const rating = Number(req.body?.rating);

      if (!reviewText.trim()) {
        res.status(400).json({ error: 'Please provide a review text to evaluate.' });
        return;
      }

      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: 'Please provide a valid star rating between 1 and 5.' });
        return;
      }

      const output = await runReviewIntegrityPipeline({ reviewText, rating });
      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Review Integrity Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  // Full 4-task ReviewMind Description Engine endpoint — returns the strict Description JSON schema directly
  app.post('/api/description/run', async (req, res) => {
    try {
      const productSpecs =
        req.body?.productSpecs && typeof req.body.productSpecs === 'object'
          ? (req.body.productSpecs as Record<string, string>)
          : {};
      const reviewInsights = {
        positive: Array.isArray(req.body?.reviewInsights?.positive)
          ? (req.body.reviewInsights.positive as string[])
          : [],
        negative: Array.isArray(req.body?.reviewInsights?.negative)
          ? (req.body.reviewInsights.negative as string[])
          : [],
      };

      const hasAnySpec = Object.values(productSpecs).some((v) => String(v ?? '').trim().length > 0);
      if (
        !hasAnySpec &&
        reviewInsights.positive.length === 0 &&
        reviewInsights.negative.length === 0
      ) {
        res.status(400).json({
          error: 'Please provide at least one product specification or review insight.',
        });
        return;
      }

      const output = await runDescriptionPipeline({ productSpecs, reviewInsights });
      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Description Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  // Full 4-task ReviewMind Competitor Engine endpoint — returns the strict Competitor JSON schema directly
  app.post('/api/competitor/run', async (req, res) => {
    try {
      const productA = typeof req.body?.productA === 'string' ? req.body.productA : '';
      const productB = typeof req.body?.productB === 'string' ? req.body.productB : '';
      const productAInsights =
        req.body?.productAInsights && typeof req.body.productAInsights === 'object'
          ? (req.body.productAInsights as Record<string, string>)
          : {};
      const productBInsights =
        req.body?.productBInsights && typeof req.body.productBInsights === 'object'
          ? (req.body.productBInsights as Record<string, string>)
          : {};

      if (!productA.trim() || !productB.trim()) {
        res.status(400).json({ error: 'Please provide names for both Product A and Product B.' });
        return;
      }

      const output = await runCompetitorPipeline({
        productA,
        productB,
        productAInsights,
        productBInsights,
      });

      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Competitor Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  // Full 5-task ReviewMind Final Intelligence Engine endpoint — returns the strict Final Intelligence JSON schema directly
  app.post('/api/final-intelligence/run', async (req, res) => {
    try {
      const userPriority = typeof req.body?.userPriority === 'string' ? req.body.userPriority : '';
      const comparisonTable = Array.isArray(req.body?.comparisonTable)
        ? (req.body.comparisonTable as CompetitorComparisonRow[])
        : [];
      const aggregatedData = (
        req.body?.aggregatedData && typeof req.body.aggregatedData === 'object'
          ? req.body.aggregatedData
          : {
              total_reviews: 0,
              positive_reviews: 0,
              negative_reviews: 0,
              high_suspicion_review_count: 0,
              aspect_stats: [],
            }
      ) as AggregatedAnalysisInput;

      if (!userPriority.trim()) {
        res.status(400).json({ error: 'Please specify a user priority for the recommendation.' });
        return;
      }

      if (comparisonTable.length === 0) {
        res.status(400).json({
          error: 'Please provide at least one feature row in the comparison table.',
        });
        return;
      }

      const output = await runFinalIntelligencePipeline({
        userPriority,
        comparisonTable,
        aggregatedData,
      });

      res.json(output);
    } catch (error) {
      const { status, userMessage } = formatGeminiApiError(error);
      console.error('[ReviewMind Final Intelligence Error]', error);
      res.status(status).json({ error: userMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReviewMind Ingestion Engine listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
