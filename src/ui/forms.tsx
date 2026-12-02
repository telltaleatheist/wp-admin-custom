/**
 * Form building blocks every screen shares. All styling comes from theme tokens
 * (see app.css, "Forms").
 */
import type { ReactNode } from 'react';
import { useId } from '@wordpress/element';

export function Card( { title, intro, id, children }: { title: string; intro?: ReactNode; id?: string; children: ReactNode } ) {
	return (
		<section className="wpac-card" id={ id } aria-labelledby={ id ? id + '-title' : undefined }>
			<header className="wpac-card__head">
				<h2 className="wpac-card__title" id={ id ? id + '-title' : undefined }>{ title }</h2>
				{ intro && <p className="wpac-card__intro">{ intro }</p> }
			</header>
			<div className="wpac-card__body">{ children }</div>
		</section>
	);
}

interface FieldProps {
	label: string;
	help?: ReactNode;
	children: ( id: string ) => ReactNode;
}

/** A label, the control, and a line of help under it. */
export function Field( { label, help, children }: FieldProps ) {
	const id = useId();
	return (
		<div className="wpac-field">
			<label className="wpac-field__label" htmlFor={ id }>{ label }</label>
			{ children( id ) }
			{ help && <p className="wpac-field__help">{ help }</p> }
		</div>
	);
}

export function TextInput( { id, value, onChange, placeholder, type = 'text', readOnly }: {
	id?: string;
	value: string | number;
	onChange?: ( v: string ) => void;
	placeholder?: string;
	type?: string;
	readOnly?: boolean;
} ) {
	return (
		<input
			id={ id }
			className="wpac-input"
			type={ type }
			value={ value }
			placeholder={ placeholder }
			readOnly={ readOnly }
			onChange={ ( e ) => onChange?.( e.target.value ) }
		/>
	);
}

export function Select< T extends string | number >( { id, value, options, onChange }: {
	id?: string;
	value: T;
	options: Array< { value: T; label: string } >;
	onChange: ( v: T ) => void;
} ) {
	return (
		<select
			id={ id }
			className="wpac-input wpac-select"
			value={ String( value ) }
			onChange={ ( e ) => {
				const raw = e.target.value;
				const match = options.find( ( o ) => String( o.value ) === raw );
				if ( match ) {
					onChange( match.value );
				}
			} }
		>
			{ options.map( ( o ) => (
				<option key={ String( o.value ) } value={ String( o.value ) }>{ o.label }</option>
			) ) }
		</select>
	);
}

/** An on/off switch with its label beside it. */
export function Toggle( { checked, onChange, label, help }: { checked: boolean; onChange: ( v: boolean ) => void; label: string; help?: ReactNode } ) {
	const id = useId();
	return (
		<div className="wpac-toggle">
			<span className="wpac-toggle__text">
				<label htmlFor={ id }>{ label }</label>
				{ help && <span className="wpac-field__help">{ help }</span> }
			</span>
			<button
				id={ id }
				type="button"
				role="switch"
				aria-checked={ checked }
				className={ 'wpac-switch' + ( checked ? ' is-on' : '' ) }
				onClick={ () => onChange( ! checked ) }
			>
				<span className="wpac-switch__knob" />
			</button>
		</div>
	);
}

export interface Choice< T extends string > {
	value: T;
	label: string;
	detail?: ReactNode;
	preview?: ReactNode;
}

/** Big, readable radio cards: one choice per card. */
export function Choices< T extends string >( { name, value, choices, onChange, columns }: {
	name: string;
	value: T;
	choices: Array< Choice< T > >;
	onChange: ( v: T ) => void;
	columns?: number;
} ) {
	return (
		<div className="wpac-choices" role="radiogroup" aria-label={ name } style={ columns ? { gridTemplateColumns: `repeat(${ columns }, minmax(0, 1fr))` } : undefined }>
			{ choices.map( ( c ) => (
				<label key={ c.value } className={ 'wpac-choice' + ( c.value === value ? ' is-on' : '' ) }>
					<input type="radio" name={ name } value={ c.value } checked={ c.value === value } onChange={ () => onChange( c.value ) } />
					{ c.preview && <span className="wpac-choice__preview">{ c.preview }</span> }
					<span className="wpac-choice__text">
						<span className="wpac-choice__label">{ c.label }</span>
						{ c.detail && <span className="wpac-choice__detail">{ c.detail }</span> }
					</span>
				</label>
			) ) }
		</div>
	);
}

export function Notice( { tone = 'info', children, action }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode; action?: ReactNode } ) {
	return (
		<div className={ 'wpac-notice wpac-notice--' + tone } role={ tone === 'error' ? 'alert' : 'status' }>
			<span className="wpac-notice__text">{ children }</span>
			{ action }
		</div>
	);
}
