// The house's own voices (server only): read from Vercel's settings by the voice routes.
/** The house's own voices: four colleagues, each copied from their own recording with their signed consent
 *  (docs: "AMES voices: recording script and costs"). Off until all are set in Vercel:
 *    AMES_PIECE_VOICES_CONSENT=yes     every colleague named below has signed
 *    AMES_PIECE_VOICES                 their ElevenLabs voice IDs, comma separated, in the order shown
 *    AMES_PIECE_VOICE_NAMES            their first names, the same order: the buttons' labels
 *    ELEVENLABS_API_KEY
 *  They only ever read the house's own description of a design as chosen (pieceStory), never free text. */
export const houseVoices = () => {
  const ids = (process.env.AMES_PIECE_VOICES ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const names = (process.env.AMES_PIECE_VOICE_NAMES ?? '').split(',').map(s => s.trim()).filter(Boolean);
  return process.env.AMES_PIECE_VOICES_CONSENT === 'yes' && process.env.ELEVENLABS_API_KEY && ids.length && names.length === ids.length
    ? { ids, names, key: process.env.ELEVENLABS_API_KEY } : null;
};
