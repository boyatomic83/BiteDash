import mongoose from "mongoose";
import { pointSchema } from "./common.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["customer", "restaurant", "driver"], required: true },
    location: { type: pointSchema, default: undefined },
    address: { type: String, default: "" },
    isOnline: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    address: this.address,
    location: this.location?.coordinates
      ? { lat: this.location.coordinates[1], lng: this.location.coordinates[0] }
      : null,
    isOnline: this.isOnline,
  };
};

export default mongoose.model("User", userSchema);
