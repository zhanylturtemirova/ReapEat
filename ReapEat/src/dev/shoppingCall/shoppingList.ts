/**
 * DEBUG ONLY re-export. The pure shopping list now lives in src/domain/shoppingList.ts so the normal
 * build does not depend on Debug modules. The Shopping Call simulation keeps importing it from here.
 */
export * from '../../domain/shoppingList';
