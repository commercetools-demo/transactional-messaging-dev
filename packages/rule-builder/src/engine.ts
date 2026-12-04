// The only file that imports the rules engine. tools/sync-shared.mjs rewrites it in the copy inside the
// Merchant Center app, where the engine sits at a different relative path.
export * from '../../notification-rules/src';
