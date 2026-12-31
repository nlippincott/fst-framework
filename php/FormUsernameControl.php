<?php

// FST Application Framework, Version 6.1
// Copyright (c) 2004-26, Norman Lippincott Jr, Saylorsburg PA USA
// All Rights Reserved
//
// The FST Application Framework, and its associated libraries, may
// be used only with the expressed permission of the copyright holder.
// Usage without permission is strictly prohibited.

namespace FST;

/**
 * Username input control.
 *
 * This is a text control with default label "Username", and flagged as
 * required.
 */
class FormUsernameControl extends FormTextControl {

	/**
	 * Control constructor.
	 *
	 * Calls the base class constructor and
	 * performs additional required initialization.
	 *
	 * @param object $form Form object to which control is attached
	 * @param string $name Control name ("name" attribute in HTML)
	 * @param string $label Control label (or other value, see description)
	 */
	public function __construct (Form $form, string $name, string $label='Username') {
		parent::__construct($form, $name, $label);
		$this->attr('data-fst', 'form-control-username');
		$this->required();
	}
}
