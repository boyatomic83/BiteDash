// Validates req.body (or req.query) with a zod schema and replaces it with the parsed value.
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join(".");
      return res.status(400).json({ message: field ? `${field}: ${issue.message}` : issue.message });
    }
    if (source === "body") req.body = result.data;
    else req.validated = result.data;
    next();
  };

// Wraps async route handlers so thrown errors reach the error handler.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
