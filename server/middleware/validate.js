const ApiError = require('../utils/ApiError');

// Validates req.body against a zod schema and replaces it with the parsed (trimmed, coerced) data.
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  req.body = result.data;
  return next();
};
