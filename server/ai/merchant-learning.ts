import { db } from "../db";
import { merchantsDictionary, type InsertMerchantDictionary } from "@shared/schema";
import { eq, like, sql } from "drizzle-orm";

export interface LearningEntry {
  pattern: string;
  normalized: string;
  categoryL1: string;
  categoryL2: string;
  description: string;
  confidence: number;
}

export class MerchantLearningService {
  // Aprender de una corrección del usuario
  async learnFromUserCorrection(
    merchantRaw: string,
    merchantNormalized: string,
    description: string,
    categoryL1: string,
    categoryL2: string,
    amount?: number
  ): Promise<void> {
    try {
      // Buscar si ya existe un patrón para este comerciante
      const existingPattern = await db
        .select()
        .from(merchantsDictionary)
        .where(eq(merchantsDictionary.pattern, merchantRaw))
        .limit(1);

      if (existingPattern.length > 0) {
        // Actualizar el patrón existente
        await db
          .update(merchantsDictionary)
          .set({
            normalized: merchantNormalized,
            defaultCategoryL1: categoryL1 as any,
            defaultCategoryL2: categoryL2,
            defaultDescription: description,
          })
          .where(eq(merchantsDictionary.pattern, merchantRaw));
      } else {
        // Crear nuevo patrón
        await db.insert(merchantsDictionary).values({
          pattern: merchantRaw,
          normalized: merchantNormalized,
          defaultCategoryL1: categoryL1 as any,
          defaultCategoryL2: categoryL2,
          defaultDescription: description,
        });
      }

      // También crear patrones generalizados para mejor reconocimiento futuro
      await this.createGeneralizedPatterns(
        merchantRaw,
        merchantNormalized,
        description,
        categoryL1,
        categoryL2
      );

    } catch (error) {
      console.error('Error learning from user correction:', error);
    }
  }

  // Buscar coincidencias en el diccionario de comerciantes
  async findMerchantMatch(merchantRaw: string): Promise<LearningEntry | null> {
    try {
      // Buscar coincidencia exacta primero
      let match = await db
        .select()
        .from(merchantsDictionary)
        .where(eq(merchantsDictionary.pattern, merchantRaw))
        .limit(1);

      if (match.length > 0) {
        const entry = match[0];
        return {
          pattern: entry.pattern,
          normalized: entry.normalized,
          categoryL1: entry.defaultCategoryL1 || '',
          categoryL2: entry.defaultCategoryL2 || '',
          description: entry.defaultDescription || '',
          confidence: 0.95
        };
      }

      // Buscar coincidencias parciales usando LIKE
      const patterns = await this.generateSearchPatterns(merchantRaw);
      
      for (const pattern of patterns) {
        match = await db
          .select()
          .from(merchantsDictionary)
          .where(like(merchantsDictionary.pattern, pattern))
          .limit(1);

        if (match.length > 0) {
          const entry = match[0];
          return {
            pattern: entry.pattern,
            normalized: entry.normalized,
            categoryL1: entry.defaultCategoryL1 || '',
            categoryL2: entry.defaultCategoryL2 || '',
            description: entry.defaultDescription || '',
            confidence: 0.8
          };
        }
      }

      return null;
    } catch (error) {
      console.error('Error finding merchant match:', error);
      return null;
    }
  }

  // Obtener todos los patrones aprendidos para un tipo de comerciante
  async getLearnedPatterns(categoryL1?: string): Promise<LearningEntry[]> {
    try {
      let results;
      if (categoryL1) {
        results = await db
          .select()
          .from(merchantsDictionary)
          .where(eq(merchantsDictionary.defaultCategoryL1, categoryL1 as any));
      } else {
        results = await db.select().from(merchantsDictionary);
      }
      
      return results.map(entry => ({
        pattern: entry.pattern,
        normalized: entry.normalized,
        categoryL1: entry.defaultCategoryL1 || '',
        categoryL2: entry.defaultCategoryL2 || '',
        description: entry.defaultDescription || '',
        confidence: 0.9
      }));
    } catch (error) {
      console.error('Error getting learned patterns:', error);
      return [];
    }
  }

  // Crear patrones generalizados para mejor reconocimiento
  private async createGeneralizedPatterns(
    merchantRaw: string,
    merchantNormalized: string,
    description: string,
    categoryL1: string,
    categoryL2: string
  ): Promise<void> {
    const patterns = this.extractGeneralPatterns(merchantRaw);
    
    for (const pattern of patterns) {
      try {
        // Verificar si el patrón ya existe
        const existing = await db
          .select()
          .from(merchantsDictionary)
          .where(eq(merchantsDictionary.pattern, pattern))
          .limit(1);

        if (existing.length === 0) {
          await db.insert(merchantsDictionary).values({
            pattern: pattern,
            normalized: merchantNormalized,
            defaultCategoryL1: categoryL1 as any,
            defaultCategoryL2: categoryL2,
            defaultDescription: description,
          });
        }
      } catch (error) {
        // Ignorar errores de duplicados
        console.log(`Pattern ${pattern} already exists or error occurred`);
      }
    }
  }

  // Extraer patrones generalizados de un nombre de comerciante
  private extractGeneralPatterns(merchantRaw: string): string[] {
    const patterns: string[] = [];
    const cleaned = merchantRaw.trim().toUpperCase();

    // Patrón 1: Remover prefijos de pago comunes
    const withoutPaymentPrefixes = cleaned
      .replace(/^(PAYU \*|MP \*|SII \*|POS \*|WEBPAY \*)/, '')
      .trim();
    
    if (withoutPaymentPrefixes !== cleaned && withoutPaymentPrefixes.length > 3) {
      patterns.push(withoutPaymentPrefixes);
    }

    // Patrón 2: Extraer el nombre base del comerciante
    const words = withoutPaymentPrefixes.split(/\s+/);
    if (words.length > 1) {
      // Tomar las primeras 2-3 palabras más significativas
      const basePattern = words.slice(0, Math.min(3, words.length)).join(' ');
      if (basePattern.length > 3) {
        patterns.push(basePattern);
      }
    }

    // Patrón 3: Remover sufijos corporativos
    const withoutSuffixes = withoutPaymentPrefixes
      .replace(/\s+(S\.A\.|SA|LTDA|SPA|RETAIL|CHILE)$/, '')
      .trim();
    
    if (withoutSuffixes !== withoutPaymentPrefixes && withoutSuffixes.length > 3) {
      patterns.push(withoutSuffixes);
    }

    // Patrón 4: Para marcas conocidas, extraer solo la marca
    const brandPatterns = this.extractBrandPatterns(cleaned);
    patterns.push(...brandPatterns);

    return Array.from(new Set(patterns)).filter(p => p.length > 3);
  }

  // Extraer patrones de marcas conocidas
  private extractBrandPatterns(merchantRaw: string): string[] {
    const patterns: string[] = [];
    const knownBrands = [
      'UBER', 'NETFLIX', 'SPOTIFY', 'AMAZON', 'APPLE', 'GOOGLE',
      'FALABELLA', 'RIPLEY', 'PARIS', 'SODIMAC', 'EASY',
      'JUMBO', 'LIDER', 'TOTTUS', 'SANTA_ISABEL',
      'COPEC', 'SHELL', 'ESSO', 'PETROBRAS',
      'MCDONALDS', 'BURGER_KING', 'KFC', 'SUBWAY',
      'STARBUCKS', 'JUAN_VALDEZ'
    ];

    for (const brand of knownBrands) {
      if (merchantRaw.includes(brand)) {
        patterns.push(brand);
      }
    }

    return patterns;
  }

  // Generar patrones de búsqueda para coincidencias parciales
  private generateSearchPatterns(merchantRaw: string): string[] {
    const patterns: string[] = [];
    const cleaned = merchantRaw.trim().toUpperCase();

    // Patrón 1: Buscar por palabras clave
    const words = cleaned.split(/\s+/).filter(word => word.length > 3);
    words.forEach(word => {
      patterns.push(`%${word}%`);
    });

    // Patrón 2: Buscar por primeras palabras
    if (words.length > 1) {
      patterns.push(`${words[0]}%`);
      patterns.push(`%${words[0]}%`);
    }

    // Patrón 3: Buscar sin prefijos de pago
    const withoutPrefixes = cleaned.replace(/^(PAYU \*|MP \*|SII \*|POS \*)/, '').trim();
    if (withoutPrefixes !== cleaned) {
      patterns.push(`%${withoutPrefixes}%`);
      patterns.push(`${withoutPrefixes}%`);
    }

    return Array.from(new Set(patterns));
  }

  // Obtener estadísticas del aprendizaje
  async getLearningStats(): Promise<{
    totalPatterns: number;
    patternsByCategory: Record<string, number>;
    recentLearnings: number;
  }> {
    try {
      const totalPatterns = await db
        .select({ count: sql<number>`count(*)` })
        .from(merchantsDictionary);

      const patternsByCategory = await db
        .select({
          category: merchantsDictionary.defaultCategoryL1,
          count: sql<number>`count(*)`
        })
        .from(merchantsDictionary)
        .groupBy(merchantsDictionary.defaultCategoryL1);

      const recentLearnings = await db
        .select({ count: sql<number>`count(*)` })
        .from(merchantsDictionary)
        .where(sql`created_at > NOW() - INTERVAL '7 days'`);

      return {
        totalPatterns: totalPatterns[0]?.count || 0,
        patternsByCategory: patternsByCategory.reduce((acc, item) => {
          if (item.category) {
            acc[item.category] = item.count;
          }
          return acc;
        }, {} as Record<string, number>),
        recentLearnings: recentLearnings[0]?.count || 0
      };
    } catch (error) {
      console.error('Error getting learning stats:', error);
      return {
        totalPatterns: 0,
        patternsByCategory: {},
        recentLearnings: 0
      };
    }
  }

  // Limpiar patrones obsoletos o duplicados
  async cleanupPatterns(): Promise<void> {
    try {
      // Remover patrones muy cortos (menos de 3 caracteres)
      await db
        .delete(merchantsDictionary)
        .where(sql`length(pattern) < 3`);

      // Remover patrones duplicados manteniendo el más reciente
      await db.execute(sql`
        DELETE FROM merchants_dictionary a
        USING merchants_dictionary b
        WHERE a.id < b.id
        AND a.pattern = b.pattern
      `);

      console.log('Pattern cleanup completed');
    } catch (error) {
      console.error('Error cleaning up patterns:', error);
    }
  }
}

export const merchantLearningService = new MerchantLearningService();