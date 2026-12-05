import { Err, Ok, type TResult } from 'tuple-result';
import { type specta } from '@/environment';
import { type IntentionsCx } from '../IntentionsCx';
import { BlockIntentionFormCx } from './BlockIntentionFormCx';
import { type TBlockIntention } from './EditBlockIntentionCx';

export class NewBlockIntentionCx {
	private readonly intentionsCx: IntentionsCx;

	public readonly formCx = new BlockIntentionFormCx({ mode: 'create' });

	constructor(intentionsCx: IntentionsCx) {
		this.intentionsCx = intentionsCx;
	}

	public copyFrom(intention: TBlockIntention): void {
		const existingNames = this.intentionsCx.$intentionIds
			.get()
			.map((id) => this.intentionsCx.getIntention(id)?.name)
			.filter((name): name is string => name != null);
		this.formCx.resetToIntention(intention, {
			name: getNextCopyName(intention.name, existingNames)
		});
	}

	public async submit(): Promise<TResult<specta.Intention, TNewBlockIntentionSubmitError>> {
		const params = this.formCx.getValidCreateIntentionParams();
		if (params == null) {
			return Err({ code: 'invalidForm' });
		}

		const [isIntentionOk, intentionErr, intention] = await this.intentionsCx.create(params);
		if (!isIntentionOk) {
			return Err({ code: 'createFailed', message: intentionErr });
		}

		if (this.shouldStartNow()) {
			const [isStartOk, startErr] = await this.intentionsCx.start(intention.id);
			if (!isStartOk) {
				return Err({ code: 'startFailed', message: startErr, intention });
			}
		}

		return Ok(intention);
	}

	public shouldStartNow(): boolean {
		return this.formCx.$form.fields.conditions
			.get()
			.some((condition) => condition.transition === 'start' && condition.mode === 'now');
	}
}

export type TNewBlockIntentionSubmitError =
	| { code: 'invalidForm' }
	| { code: 'createFailed'; message: string }
	| { code: 'startFailed'; message: string; intention: specta.Intention };

function getNextCopyName(sourceName: string, existingNames: string[]): string {
	const baseName = sourceName.replace(/^(.+) \(\d+\)$/, '$1');
	const prefix = `${baseName} (`;
	const nextNumber = existingNames.reduce((next, name) => {
		if (!name.startsWith(prefix) || !name.endsWith(')')) {
			return next;
		}
		const number = Number(name.slice(prefix.length, -1));
		return Number.isInteger(number) && number > 0 ? Math.max(next, number + 1) : next;
	}, 1);
	const suffix = ` (${nextNumber})`;
	let availableBaseName = '';
	for (const character of baseName) {
		if (availableBaseName.length + character.length > 80 - suffix.length) {
			break;
		}
		availableBaseName += character;
	}
	return `${availableBaseName.trimEnd()}${suffix}`;
}
