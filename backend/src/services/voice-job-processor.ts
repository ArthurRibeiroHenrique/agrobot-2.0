import { ActivityDraft, Intent } from '../schemas/activity.schema';
import { askFromVoice, VoiceAnswer } from './assistant.service';
import { transcribeAudio } from './transcription.service';
import { extractActivityFromTranscript } from './extraction.service';
import { buildDrafts, emptyDraft, recordingDate, todayInTimezone } from './draft.service';
import { listChains, listFields } from './farm.service';
import { findVoiceJobById, updateVoiceJob } from './voice-job.service';
import { removeAudio } from './storage.service';
import { env } from '../config/env';

const PROCESSABLE_STATUSES = ['queued', 'transcribing', 'extracting'];

// Depois da transcrição salva, o áudio não é mais usado. Apagar poupa o armazenamento e evita
// guardar a voz do produtor sem necessidade (LGPD). Falha ao apagar não derruba o processamento.
async function discardAudio(audioPath: string): Promise<void> {
  if (env.KEEP_AUDIO_AFTER_PROCESSING) return;

  await removeAudio(audioPath).catch((error) => {
    console.error('Não foi possível apagar o áudio processado:', error);
  });
}

export async function processVoiceJob(
  jobId: string,
  options: { isLastAttempt: boolean }
): Promise<void> {
  const job = await findVoiceJobById(jobId);

  // Registro apagado ou já processado: não há o que repetir.
  if (!job || !PROCESSABLE_STATUSES.includes(job.status)) {
    return;
  }

  try {
    if (!job.audio_path) {
      throw new Error('Caminho do áudio não encontrado');
    }

    await updateVoiceJob(jobId, {
      status: 'transcribing',
      attempts: (job.attempts ?? 0) + 1
    });

    // Os nomes dos talhões ajudam a transcrição e depois a interpretação.
    const fields = job.user_id ? await listFields(job.user_id) : [];
    // As cadeias da propriedade escolhem os termos do glossário e os modelos de extração.
    const chains = job.user_id ? await listChains(job.user_id) : [];
    const transcript = (
      await transcribeAudio(
        job.audio_path,
        fields.map((field) => field.name),
        chains
      )
    ).trim();

    await updateVoiceJob(jobId, {
      status: 'extracting',
      transcript
    });

    const metadata = (job.metadata ?? {}) as Record<string, unknown>;
    // "Hoje" é o dia em que o produtor gravou, que pode ser anterior ao envio (fila offline).
    const today = todayInTimezone(
      typeof metadata.timezone === 'string' ? metadata.timezone : null,
      recordingDate(metadata.recorded_at)
    );

    // Um rascunho por atividade relatada; a fala pode citar vários talhões.
    let drafts: ActivityDraft[];
    let intent: Intent = 'registro';
    let answer: VoiceAnswer | null = null;

    if (!transcript) {
      // Áudio sem fala: não há o que interpretar.
      drafts = [emptyDraft(transcript, today)];
    } else {
      const extraction = await extractActivityFromTranscript(transcript, {
        today,
        fields,
        chains
      });

      drafts = buildDrafts(extraction, {
        transcript,
        fields,
        today,
        chains,
        preselectedFieldId:
          typeof metadata.field_id === 'string' ? metadata.field_id : null
      });

      // Registros antigos sem dono não têm histórico para o assistente consultar.
      intent = job.user_id ? extraction.intent : 'registro';

      if (job.user_id && (intent === 'pergunta' || intent === 'ambos')) {
        answer = await askFromVoice({
          userId: job.user_id,
          voiceJobId: jobId,
          question: extraction.question?.trim() || transcript,
          timezone: typeof metadata.timezone === 'string' ? metadata.timezone : null,
          // A atividade relatada junto ainda não está no diário: vai como contexto.
          pendingReport: intent === 'ambos' ? transcript : null
        });
      }
    }

    // Só pergunta: já está respondida. Registro, ambos ou incerto: o produtor confere.
    await updateVoiceJob(jobId, {
      status: intent === 'pergunta' ? 'answered' : 'needs_confirmation',
      intent,
      // draft guarda o primeiro, para versões do aplicativo que só conhecem um rascunho.
      draft: drafts[0],
      drafts,
      answer,
      error: null
    });

    await discardAudio(job.audio_path);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);

    await updateVoiceJob(jobId, {
      status: options.isLastAttempt ? 'failed' : 'queued',
      error: message
    }).catch(() => {
      console.error('Erro ao registrar falha do voice job');
    });

    // Sem mais tentativas, o áudio não será processado de novo.
    if (options.isLastAttempt && job.audio_path) {
      await discardAudio(job.audio_path);
    }

    // Relança para a fila agendar a próxima tentativa.
    throw error;
  }
}
