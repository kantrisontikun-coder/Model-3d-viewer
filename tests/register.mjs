// Lets `node --test` run the TypeScript sources directly (Node ≥ 22.18 strips the types).
// The sources import without file extensions (bundler style), which Node does not resolve itself.
import { registerHooks } from "node:module";

registerHooks({
    resolve(specifier, context, next) {
        try {
            return next(specifier, context);
        } catch (err) {
            for (const ext of [".ts", ".js"]) {
                try {
                    return next(specifier + ext, context);
                } catch { /* try the next extension; the original error is thrown below */ }
            }
            throw err;
        }
    }
});
