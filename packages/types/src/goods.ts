import { z } from 'zod';
import { eventTypeSchema } from './event';

/** What a combiner makes. Every recipe has a product of its own, so the product is also the id of the recipe. */
export const productTypeSchema = z.enum(['digest', 'checked_article', 'report', 'exclusive', 'front_page', 'sensation', 'day_map']);
export type ProductType = z.infer<typeof productTypeSchema>;
export const PRODUCT_TYPES = productTypeSchema.options;

/** Everything that rides on a line and stands in the warehouse: boxes from the belt and products. */
export const goodsTypeSchema = z.enum([...eventTypeSchema.options, ...productTypeSchema.options]);
export type GoodsType = z.infer<typeof goodsTypeSchema>;
export const GOODS_TYPES = goodsTypeSchema.options;
