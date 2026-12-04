import path from 'path';
import { toFile } from 'openai';

import { aiModels, transcriptionClient } from '../lib/openai';
import { Cadeia, montarPromptDeTranscricao } from '../rules/cadeias';
import { downloadAudio } from './storage.service';

// Texto de contexto enviado ao modelo de voz junto com o áudio: termos do glossário regional
// (src/config/glossario-regional.json), primeiro os das cadeias do produtor, e os talhões dele.
// Sem contexto o modelo erra palavras da roça (ex.: "ureia" virando "durei").
export function buildTranscriptionPrompt(
  fieldNames: string[] = [],
  chains: Cadeia[] = []
): string {
  return montarPromptDeTranscricao(chains, fieldNames);
}

export async function transcribeBuffer(
  buffer: Buffer,
  filename: string,
  fieldNames: string[] = [],
  chains: Cadeia[] = []
): Promise<string> {
  const transcription = await transcriptionClient.audio.transcriptions.create({
    file: await toFile(buffer, filename),
    model: aiModels.transcription,
    language: 'pt',
    prompt: buildTranscriptionPrompt(fieldNames, chains)
  });

  return transcription.text ?? '';
}

export async function transcribeAudio(
  storagePath: string,
  fieldNames: string[] = [],
  chains: Cadeia[] = []
): Promise<string> {
  const buffer = await downloadAudio(storagePath);

  return transcribeBuffer(buffer, path.basename(storagePath), fieldNames, chains);
}
