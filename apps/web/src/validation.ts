import { z } from 'zod'

// The standalone app never allows eval. Set this before schemas are initialized.
z.config({ jitless: true })
