# Theatre 3D · Cinema Seat Selection Engine

An interactive WebGL / Three.js 3D cinema seat-booking experience built for ticketing platforms (BookMyShow-compatible). Every 2D theatre seating chart compiles deterministically into a physically proportioned 3D auditorium with live movie playback, dynamic screen bounce lighting, animated seated guests, and first-person seat sightline inspection.

## Features

- **Exact 2D ↔ 3D Layout Sync**: Sparse grid compilation supporting `seatLayout.colAreas.objArea` JSON payloads (`GridRowId`, `PhyRowId`, `GridSeatNum`, `SeatStatus`) as well as multi-tier, curved, and balcony halls.
- **Screen-Type Architecture Profiles**: Automatically adapts screen size, aspect ratio, curvature, curtains, rake steepness, and auditorium trims across `4K_LASER_ATMOS`, `IMAX`, `GOLD_CLASS`, `CLASSIC_BALCONY`, and `4DX`.
- **Interior Door Entrance & Smooth Drill-Down**: Enters directly through the open auditorium doors with theatre marquee signage, rises smoothly to the top-down zone picker, and drills monotonically into section, block, and eye-level seat POV.
- **Live Playing Movie & Dynamic Bounce Light**: Procedural multi-act CinemaScope movie playback with real-time screen bounce lighting and volumetric RGB laser projector beams.
- **Animated Moviegoers & Multi-Seat Booking**: Instanced articulated viewers on every booked seat with shader-driven breathing, head turns, and snacking; supports selecting and previewing screen views from up to 10 tickets per booking.
- **Holographic 3D Ticket Card**: Displays movie poster, movie title, showtime, venue, seat details, synced 2D minimap, barcode, and animated `BOOKED` stamp.

## Development

```bash
npm install
npm run dev      # http://localhost:5190
npm run build    # dist/
```

## Integration API (`window.BookMyShow3D`)

```js
// Load any live BookMyShow-style seat layout JSON payload dynamically
window.BookMyShow3D.loadBookMyShowPayload(payload, {
  screenProfile: 'IMAX', // '4K_LASER_ATMOS' | 'IMAX' | 'GOLD_CLASS' | 'CLASSIC_BALCONY' | '4DX'
  movieId: 'mayan',
});

// Switch built-in presets, movies, or showtimes
window.BookMyShow3D.loadTheatre('imax');
window.BookMyShow3D.setMovie('odyssey');
window.BookMyShow3D.setShowtime('1900');
window.BookMyShow3D.selectSeat('N', 17);
```

Deep-linking via URL query parameters is also supported: `?venue=imax&movie=odyssey&showtime=1000`.
