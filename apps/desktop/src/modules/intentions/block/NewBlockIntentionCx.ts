import { Err, Ok, type TResult } from 'tuple-result';
import { type specta } from '@/environment';
import { type IntentionsCx } from '../IntentionsCx';
import {
	blockIntentionFormConfig,
	BlockIntentionFormCx,
	getFormDataFromIntention,
	type TBlockIntentionFormData
} from './BlockIntentionFormCx';

export class NewBlockIntentionCx {
	private readonly intentionsCx: IntentionsCx;

	public readonly formCx: BlockIntentionFormCx;

	constructor(intentionsCx: IntentionsCx, options: TNewBlockIntentionCxOptions = {}) {
		const { template = null } = options;
		this.intentionsCx = intentionsCx;
		this.formCx = new BlockIntentionFormCx({
			mode: 'create',
			initialData: template != null ? this.getTemplateFormData(template) : undefined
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

	private getTemplateFormData(intention: specta.Intention): TBlockIntentionFormData | undefined {
		const formData = getFormDataFromIntention(intention);
		if (formData == null) {
			return undefined;
		}

		const existingNames = this.intentionsCx.$intentionIds
			.get()
			.map((id) => this.intentionsCx.getIntention(id)?.name)
			.filter((name): name is string => name != null);
		return { ...formData, name: getNextNumberedName(intention.name, existingNames) };
	}
}

export type TNewBlockIntentionSubmitError =
	| { code: 'invalidForm' }
	| { code: 'createFailed'; message: string }
	| { code: 'startFailed'; message: string; intention: specta.Intention };

interface TNewBlockIntentionCxOptions {
	template?: specta.Intention | null;
}

// Note: Picks the next free numbered suffix, so "Focus" and "Focus (1)" both become "Focus (2)" when "Focus (1)" exists
function getNextNumberedName(sourceName: string, existingNames: string[]): string {
	const baseName = sourceName.replace(/ \(\d+\)$/, '');
	const prefix = `${baseName} (`;
	const nextNumber = existingNames.reduce((next, name) => {
		if (!name.startsWith(prefix) || !name.endsWith(')')) {
			return next;
		}
		const number = Number(name.slice(prefix.length, -1));
		return Number.isInteger(number) && number > 0 ? Math.max(next, number + 1) : next;
	}, 1);
	const suffix = ` (${nextNumber})`;
	const maxBaseLength = blockIntentionFormConfig.name.maxLength - suffix.length;
	return `${baseName.slice(0, maxBaseLength).trimEnd()}${suffix}`;
}
