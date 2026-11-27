import mongoose from "mongoose";
import { pointSchema } from "./common.js";

const { ObjectId } = mongoose.Schema.Types;

export const STATUSES = ["PLACED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP", "DELIVERED", "REJECTED", "CANCELLED"];

const orderSchema = new mongoose.Schema(
  {
    customer: { type: ObjectId, ref: "User", required: true, index: true },
    restaurant: { type: ObjectId, ref: "Restaurant", required: true, index: true },
    driver: { type: ObjectId, ref: "User", default: null, index: true },
    items: [
      {
        menuItem: { type: ObjectId, ref: "MenuItem" },
        name: String,
        price: Number,
        qty: Number,
        addedBy: { type: ObjectId, ref: "User" },
        _id: false,
      },
    ],
    subtotal: Number,
    deliveryFee: { type: Number, default: 30 },
    total: Number,
    status: { type: String, enum: STATUSES, default: "PLACED", index: true },
    paymentMethod: { type: String, enum: ["COD", "MOCK_ONLINE"], default: "COD" },
    isPaid: { type: Boolean, default: false },
    deliveryAddress: String,
    deliveryLocation: pointSchema,
    placedAt: Date,
    acceptedAt: Date,
    preparingAt: Date,
    readyAt: Date,
    pickedUpAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
    rejectedAt: Date,
    eta: { minutes: Number, low: Number, high: Number, updatedAt: Date },
    etaAtPlacement: Number,
    group: { type: ObjectId, ref: "GroupCart", default: null },
    participants: [{ type: ObjectId, ref: "User" }], // customer + group members
    splits: [{ user: { type: ObjectId, ref: "User" }, name: String, amount: Number, _id: false }],
    deliveryOtp: String,
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);
