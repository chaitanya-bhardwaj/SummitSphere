const mongoose = require('mongoose');

const trekSchema = new mongoose.Schema({
  name:         { type: String, required: true },
  state:        { type: String, required: true },
  difficulty:   { type: String, enum: ['Easy', 'Moderate', 'Hard'], required: true },
  duration:     { type: Number, required: true },
  maxAltitude:  { type: Number },
  description:  { type: String },
  sourceUrl: String,
  coordinateUrl: String,
  photo: { type: new mongoose.Schema({ author: String, license: String, licenseUrl: String, source: String, title: String }, { _id: false }) },
  osmId: { type: Number, unique: true, sparse: true },
  trackName: String,
  mapLabel: String,
  wayIds: { type: [Number], default: undefined },
  terrain: { type: mongoose.Schema.Types.Mixed, select: false },
  lines: { type: [[[Number]]], default: undefined, select: false },
  imageUrl:     { type: String },
  user_id:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  startPoint:   { type: String },
  endPoint:     { type: String },
  guide: {
    type: new mongoose.Schema({
      distance: String, highPointM: Number, season: String, budget: [Number],
      access: String, days: [String], stay: String, permits: String,
      packing: String, water: String, signal: String, sources: [String],
    }, { _id: false }),
    select: false,
  },
  rating:       { type: String },

  location: {
    type: { type: String, default: 'Point' },
    coordinates: { lat: Number, lng: Number }
  },

  itinerary: [{
    day:          { type: Number, required: true },
    title:        { type: String, required: true },
    description:  { type: String },
    locationName: { type: String },
    coordinates:  { type: [Number], required: true }
  }],

  geometry: {
    type:        { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }
  },

  isModerated: { type: Boolean, default: false },
}, { timestamps: true });

trekSchema.index({ geometry: '2dsphere' });

module.exports = mongoose.model('Trek', trekSchema);
