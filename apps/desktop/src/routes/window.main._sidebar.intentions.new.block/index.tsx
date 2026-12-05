import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useFeatureState } from 'feature-react/state';
import React from 'react';
import * as z from 'zod';
import { Button, ContentPage, useToastsCx } from '@/components';
import {
	BlockSection,
	NameSection,
	NewBlockIntentionCx,
	useIntentionsCx,
	WhenSection
} from '@/modules/intentions';

export const Route = createFileRoute('/window/main/_sidebar/intentions/new/block/')({
	validateSearch: (search) => {
		const result = SNewBlockIntentionRouteSearch.safeParse(search);
		return result.success ? result.data : {};
	},
	component: RouteComponent
});

const SNewBlockIntentionRouteSearch = z.object({
	templateId: z.number().int().positive().optional()
});

function RouteComponent() {
	const navigate = useNavigate();
	const { templateId } = Route.useSearch();
	const intentionsCx = useIntentionsCx();
	const toastsCx = useToastsCx();
	const cx = React.useMemo(
		() =>
			new NewBlockIntentionCx(intentionsCx, {
				template: templateId != null ? intentionsCx.getIntention(templateId) : null
			}),
		[intentionsCx, templateId]
	);
	const { formCx } = cx;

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

	// MARK: - UI

	return (
		<ContentPage
			title="Block Intention"
			subtitle="Set what gets blocked, when it runs, and how firmly it should hold."
			backTo="/window/main/intentions/new"
		>
			<form
				onSubmit={handleSubmit}
				// Note: Use inert instead of disabling section inputs so quick submits do not flicker fields
				inert={isSubmitting}
				aria-busy={isSubmitting}
				className="space-y-5"
			>
				<NameSection formCx={formCx} autoFocus />
				<BlockSection formCx={formCx} />
				<WhenSection formCx={formCx} />

				<div className="flex justify-end">
					<Button type="submit" variant="primary" disabled={isSubmitting}>
						{isSubmitting ? 'Creating' : 'Create Intention'}
					</Button>
				</div>
			</form>
		</ContentPage>
	);
}
