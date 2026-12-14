export const playerSpring = { type: 'spring' as const, stiffness: 150, damping: 20, mass: 0.7, restDelta: 0.5, restSpeed: 10 }

// Measured bottom-to-stage flight; separate from the Cover Flow mode spring.
export const playerFlightSpring = { type: 'spring' as const, stiffness: 300, damping: 30, mass: 1, restDelta: 0.5, restSpeed: 10 }
