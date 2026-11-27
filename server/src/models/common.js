import mongoose from "mongoose";

export const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
  },
  { _id: false }
);

export const toPoint = (lat, lng) => ({ type: "Point", coordinates: [Number(lng), Number(lat)] });
export const fromPoint = (p) => (p?.coordinates ? { lat: p.coordinates[1], lng: p.coordinates[0] } : null);
