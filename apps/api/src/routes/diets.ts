import { Hono } from 'hono';
import {
  DietResearchRequestSchema,
  type DietResearchRequest,
} from '@tastechef/shared';
import { listDietPresets, researchDiet } from '../lib/dietResearch.js';
import { getValidBody, validateBody } from '../middleware/validator.js';

export const dietRoutes = new Hono();

/** GET /api/v1/diets — the built-in catalogue, used by web/mobile pickers. */
dietRoutes.get('/', (c) => c.json({ data: listDietPresets() }));

/**
 * POST /api/v1/diets/research — turns a free-text diet into structured recipe
 * constraints. Public and rate-limited like every /api/v1 route: only the diet
 * name is sent to the search provider, never user or pantry data.
 */
dietRoutes.post('/research', validateBody(DietResearchRequestSchema), async (c) => {
  const { name, force } = getValidBody<DietResearchRequest>(c);

  try {
    const result = await researchDiet(name, { force });
    return c.json({
      data: result.diet,
      meta: {
        provider: result.provider,
        cached: result.cached,
        online: result.online,
      },
    });
  } catch (error) {
    console.error('Diet research failed:', error);
    return c.json({ error: 'Diet research failed. The offline diet rules are still available.' }, 502);
  }
});
