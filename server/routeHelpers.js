function fail(res, status, message) {
  return res.status(status).json({ message });
}

function validId(id) {
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
}

function validImage(imageId, source) {
  if (typeof imageId !== "string") return false;
  if (source === "pixabay") return /^\d{1,20}$/.test(imageId);
  if (source === "aestra") return validId(imageId);
  return false;
}

module.exports = { fail, validId, validImage };
