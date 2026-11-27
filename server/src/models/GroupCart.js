import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const groupCartSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    host: { type: ObjectId, ref: "User", required: true },
    restaurant: { type: ObjectId, ref: "Restaurant", required: true },
    members: [{ user: { type: ObjectId, ref: "User" }, name: String, joinedAt: Date, _id: false }],
    items: [
      {
        menuItem: { type: ObjectId, ref: "MenuItem" },
        name: String,
        price: Number,
        qty: Number,
        isVeg: Boolean,
        addedBy: { type: ObjectId, ref: "User" },
        addedByName: String,
      },
    ],
    status: { type: String, enum: ["OPEN", "LOCKED", "ORDERED", "CANCELLED"], default: "OPEN" },
    order: { type: ObjectId, ref: "Order", default: null },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 2 * 60 * 60 * 1000) },
  },
  { timestamps: true }
);

export default mongoose.model("GroupCart", groupCartSchema);
