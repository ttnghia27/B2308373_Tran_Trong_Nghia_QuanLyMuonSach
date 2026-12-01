require("dotenv").config();

const mongoose = require("mongoose");

const removeDocGiaTrangThai = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const result = await mongoose.connection
    .collection("DOCGIA")
    .updateMany({ TRANGTHAI: { $exists: true } }, { $unset: { TRANGTHAI: "" } });

  console.log(`Removed TRANGTHAI from ${result.modifiedCount} reader record(s).`);
};

removeDocGiaTrangThai()
  .catch((error) => {
    console.error("Failed to remove reader TRANGTHAI:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
