import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useFeatureState } from 'feature-react/state';
import React from 'react';
import { Button, ContentPage, Select, useToastsCx } from '@/components';
import {
	BlockSection,
	NameSection,
	NewBlockIntentionCx,
	useIntentionsCx,
	WhenSection,
	type TBlockIntention
} from '@/modules/intentions';
import { SettingsGroup, SettingsRow } from '@/modules/settings';

export const Route = createFileRoute('/window/main/_sidebar/intentions/new/block/')({
	component: RouteComponent
});

function RouteComponent() {
	const navigate = useNavigate();
	const intentionsCx = useIntentionsCx();
	const toastsCx = useToastsCx();
	const cx = React.useMemo(() => new NewBlockIntentionCx(intentionsCx), [intentionsCx]);
	const { formCx } = cx;
	const intentionIds = useFeatureState(intentionsCx.$intentionIds);
	const resetRevision = useFeatureState(formCx.$resetRevision);
	const [sourceId, setSourceId] = React.useState<number | null>(null);
	const [copyAnnouncement, setCopyAnnouncement] = React.useState('');
	const blockIntentions = intentionIds
		.map((id) => intentionsCx.getIntention(id))
		.filter((intention): intention is TBlockIntention => intention?.behavior.type === 'block')
		.sort((a, b) => a.name.localeCompare(b.name));
	const selectedSource = blockIntentions.find((intention) => intention.id === sourceId) ?? null;

	const isSubmitting = useFeatureState(formCx.$form.isSubmitting);

	// MARK: - Actions

	const handleValidSubmit = React.useCallback(async () => {
		const [isIntentionOk, intentionErr, intention] = await cx.submit();
		if (!isIntentionOk) {
			switch (intentionErr.code) {
				case 'createFailed':
					toastsCx.add({
						type: 'error',
						title: 'Could not create Intention',
						description: intentionErr.message
					});
					break;
				case 'startFailed':
					toastsCx.add({
						type: 'error',
						title: 'Created Intention, but could not start it',
						description: intentionErr.message
					});
					void navigate({
						to: '/window/main/intentions/$intentionId',
						params: { intentionId: intentionErr.intention.id }
					});
					break;
				default:
				// do nothing
			}
			return;
		}

		toastsCx.add({
			type: 'success',
			title: cx.shouldStartNow() ? 'Created and began Intention' : 'Created Intention'
		});

		void navigate({
			to: '/window/main/intentions/$intentionId',
			params: { intentionId: intention.id }
		});
	}, [cx, navigate, toastsCx]);

	const handleSubmit = React.useCallback(
		(event: React.FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			void formCx.$form.submit({
				onValidSubmit: handleValidSubmit,
				context: { event }
			});
		},
		[formCx, handleValidSubmit]
	);

	const handleCopy = () => {
		if (selectedSource == null) {
			return;
		}
		if (
			formCx.$form.isDirty.get() &&
			!window.confirm('Replace your changes with settings from the selected Intention?')
		) {
			return;
		}
		cx.copyFrom(selectedSource);
		setCopyAnnouncement(`Copied settings from ${selectedSource.name}.`);
	};

	// MARK: - UI

	return (
		<ContentPage
			title="Block Intention"
			subtitle="Set what gets blocked, when it runs, and how firmly it should hold."
			backTo="/window/main/intentions/new"
		>
			<form
				key={resetRevision}
				onSubmit={handleSubmit}
				// Note: Use inert instead of disabling section inputs so quick submits do not flicker fields
				inert={isSubmitting}
				aria-busy={isSubmitting}
				className="space-y-5"
			>
				{blockIntentions.length > 0 && (
					<SettingsGroup>
						<SettingsRow
							label="Copy from existing"
							description="Reuse its settings in this form. The original stays unchanged."
							className="flex-wrap"
							contentClassName="min-w-0 flex-wrap"
						>
							<Select
								value={sourceId ?? ''}
								onChange={(event) =>
									setSourceId(event.target.value === '' ? null : Number(event.target.value))
								}
								aria-label="Existing Block Intention"
								className="max-w-48 min-w-36 truncate"
								disabled={isSubmitting}
							>
								<option value="">Choose Intention</option>
								{blockIntentions.map((intention) => (
									<option key={intention.id} value={intention.id}>
										{intention.name}
									</option>
								))}
							</Select>
							<Button
								type="button"
								variant="soft"
								disabled={selectedSource == null || isSubmitting}
								onClick={handleCopy}
							>
								Copy settings
							</Button>
						</SettingsRow>
					</SettingsGroup>
				)}
				<NameSection formCx={formCx} autoFocus />
				<BlockSection formCx={formCx} />
				<WhenSection formCx={formCx} />

				<div className="flex justify-end">
					<Button type="submit" variant="primary" disabled={isSubmitting}>
						{isSubmitting ? 'Creating' : 'Create Intention'}
					</Button>
				</div>
			</form>
			<span className="sr-only" role="status">
				{copyAnnouncement}
			</span>
		</ContentPage>
	);
}
