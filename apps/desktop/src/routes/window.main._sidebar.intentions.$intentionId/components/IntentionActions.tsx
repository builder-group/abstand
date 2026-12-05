import { useNavigate } from '@tanstack/react-router';
import React from 'react';
import {
	Button,
	CopyIcon,
	DropMenu,
	DropMenuContent,
	DropMenuItem,
	DropMenuTrigger,
	MoreVerticalIcon,
	PauseIcon,
	PlayIcon,
	Trash2Icon,
	useToastsCx
} from '@/components';
import { useIntentionsCx, type EditBlockIntentionCx } from '@/modules/intentions';
import { useIntentionDeleteDialog } from './IntentionDeleteDialog';
import { useIntentionEndEarlyDialog } from './IntentionEndEarlyDialog';

export const IntentionActions: React.FC<TIntentionActionsProps> = (props) => {
	const {
		cx,
		isActive,
		autoRunAction,
		onAutoRunActionConsumed,
		hasUnsavedChanges = false,
		isDisabled = false,
		editActions
	} = props;
	const navigate = useNavigate();
	const intentionsCx = useIntentionsCx();
	const toastsCx = useToastsCx();

	const consumedAutoRunActionRef = React.useRef<string | null>(null);

	const manualStartCondition = cx.intention.conditions.find(
		(condition) => condition.transition === 'start' && condition.rule.type === 'manual'
	);
	const manualEndCondition = cx.intention.conditions.find(
		(condition) => condition.transition === 'end' && condition.rule.type === 'manual'
	);

	const isPaused = cx.intention.pausedAt != null;

	const {
		dialog: deleteDialog,
		isPending: isDeletePending,
		open: openDeleteDialog
	} = useIntentionDeleteDialog({ cx, isActive });
	const {
		dialog: endEarlyDialog,
		endEarly,
		isPending: isEndEarlyPending
	} = useIntentionEndEarlyDialog({ cx, isActive });

	const [pendingSessionAction, setPendingSessionAction] =
		React.useState<TPendingSessionAction | null>(null);
	const [pendingPauseAction, setPendingPauseAction] = React.useState<TPendingPauseAction | null>(
		null
	);
	const isPending =
		pendingSessionAction != null ||
		pendingPauseAction != null ||
		isDeletePending ||
		isEndEarlyPending;
	const shouldShowSessionAction =
		isActive || (!isPaused && manualStartCondition != null && !hasUnsavedChanges);

	// MARK: - Actions

	const handleSessionAction = React.useCallback(async () => {
		if (isActive) {
			if (manualEndCondition == null) {
				endEarly();
				return;
			}

			setPendingSessionAction('end');
			const [isSessionOk, sessionErr] = await intentionsCx.complete(
				cx.intention.id,
				manualEndCondition.id
			);
			setPendingSessionAction(null);

			if (!isSessionOk) {
				toastsCx.add({
					type: 'error',
					title: 'Could not end Intention',
					description: sessionErr
				});
			}
			return;
		}

		if (manualStartCondition == null) {
			return;
		}

		setPendingSessionAction('start');
		const [isSessionOk, sessionErr] = await intentionsCx.start(cx.intention.id);
		setPendingSessionAction(null);

		if (!isSessionOk) {
			toastsCx.add({
				type: 'error',
				title: 'Could not begin Intention',
				description: sessionErr
			});
		}
	}, [
		cx.intention.id,
		endEarly,
		intentionsCx,
		isActive,
		manualStartCondition,
		manualEndCondition,
		toastsCx
	]);

	const handlePauseAction = React.useCallback(async () => {
		const nextAction = isPaused ? 'resume' : 'pause';
		setPendingPauseAction(nextAction);
		const [isIntentionOk, intentionErr] =
			nextAction === 'pause'
				? await intentionsCx.pause(cx.intention.id)
				: await intentionsCx.resume(cx.intention.id);
		setPendingPauseAction(null);

		if (!isIntentionOk) {
			toastsCx.add({
				type: 'error',
				title: nextAction === 'pause' ? 'Could not pause Intention' : 'Could not resume Intention',
				description: intentionErr
			});
			return;
		}

		toastsCx.add({
			type: 'success',
			title: getPauseSuccessTitle(nextAction, isActive)
		});
	}, [cx.intention.id, intentionsCx, isActive, isPaused, toastsCx]);

	const handleUseAsTemplateAction = React.useCallback(() => {
		void navigate({
			to: '/window/main/intentions/new/block',
			search: { templateId: cx.intention.id }
		});
	}, [cx.intention.id, navigate]);

	// MARK: - Effects

	React.useEffect(() => {
		if (autoRunAction == null) {
			consumedAutoRunActionRef.current = null;
			return;
		}

		if (!isActive || isDisabled || isPending) {
			return;
		}

		const autoRunActionKey = `${cx.intention.id}:${autoRunAction}`;
		if (consumedAutoRunActionRef.current === autoRunActionKey) {
			return;
		}

		consumedAutoRunActionRef.current = autoRunActionKey;
		// Clear the URL action before running so it stays one-shot even if the action opens a dialog or fails
		onAutoRunActionConsumed?.(autoRunAction);

		queueMicrotask(() => {
			switch (autoRunAction) {
				case 'end':
					void handleSessionAction();
					break;
				default:
				// do nothing
			}
		});
	}, [
		autoRunAction,
		cx.intention.id,
		handleSessionAction,
		isActive,
		isDisabled,
		isPending,
		onAutoRunActionConsumed
	]);

	// MARK: - UI

	return (
		<>
			{editActions}
			{shouldShowSessionAction && (
				<Button
					type="button"
					variant={isActive ? 'default' : 'primary'}
					disabled={isDisabled || isPending}
					onClick={handleSessionAction}
				>
					{isActive ? (manualEndCondition != null ? 'End' : 'End early') : 'Begin'}
				</Button>
			)}
			<DropMenu>
				<DropMenuTrigger
					render={
						<Button
							type="button"
							aria-label="More Intention actions"
							variant="ghost"
							size="icon-sm"
							disabled={isDisabled || isPending}
						>
							<MoreVerticalIcon />
						</Button>
					}
				/>
				<DropMenuContent side="bottom" align="end" className="w-48">
					<DropMenuItem
						disabled={isDisabled || isPending || hasUnsavedChanges}
						onClick={handlePauseAction}
					>
						{isPaused ? <PlayIcon /> : <PauseIcon />}
						<span>{getPauseActionLabel({ isActive, isPaused })}</span>
					</DropMenuItem>
					<DropMenuItem
						// Note: Disabled with unsaved changes because the template is the saved Intention
						disabled={isDisabled || isPending || hasUnsavedChanges}
						onClick={handleUseAsTemplateAction}
					>
						<CopyIcon />
						<span>Use as Template…</span>
					</DropMenuItem>
					<DropMenuItem
						variant="destructive"
						disabled={isDisabled || isPending}
						onClick={openDeleteDialog}
					>
						<Trash2Icon />
						<span>Delete Intention</span>
					</DropMenuItem>
				</DropMenuContent>
			</DropMenu>
			{endEarlyDialog}
			{deleteDialog}
		</>
	);
};

interface TIntentionActionsProps {
	cx: EditBlockIntentionCx;
	isActive: boolean;
	autoRunAction?: TIntentionAutoRunAction;
	onAutoRunActionConsumed?: (action: TIntentionAutoRunAction) => void;
	hasUnsavedChanges?: boolean;
	isDisabled?: boolean;
	editActions?: React.ReactNode;
}

export type TIntentionAutoRunAction = 'end';
type TPendingSessionAction = 'start' | 'end';
type TPendingPauseAction = 'pause' | 'resume';

function getPauseActionLabel(options: { isActive: boolean; isPaused: boolean }): string {
	const { isActive, isPaused } = options;
	if (isPaused) {
		return 'Resume Intention';
	}
	if (isActive) {
		return 'Pause After This Run';
	}
	return 'Pause Intention';
}

function getPauseSuccessTitle(action: TPendingPauseAction, isActive: boolean): string {
	if (action === 'resume') {
		return 'Resumed Intention';
	}
	if (isActive) {
		return 'Will pause after this run';
	}
	return 'Paused Intention';
}
