import raw from '../../data/questions.json';
import type { Question } from './types';

/** 出題順に並んだ問題。先頭が最初の日の問題。 */
export const QUESTIONS = raw as Question[];
