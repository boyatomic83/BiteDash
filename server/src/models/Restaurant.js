import mongoose from "mongoose";
import { pointSchema } from "./common.js";

const restaurantSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    cuisine: { type: String, required: true },
    address: { type: String, default: "" },
    image: { type: String, default: "" },
    location: { type: pointSchema, required: true },
    isOpen: { type: Boolean, default: true },
    ratingAvg: { type: Number, default: 4.0 },
  },
  { timestamps: true }
);

restaurantSchema.index({ location: "2dsphere" });

export default mongoose.model("Restaurant", restaurantSchema);
