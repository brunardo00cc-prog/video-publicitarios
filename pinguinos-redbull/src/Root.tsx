import React from 'react';
import {Composition} from 'remotion';
import {Anuncio, TOTAL} from './Anuncio';

export const Root: React.FC = () => (
  <Composition id="Anuncio" component={Anuncio} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
);
