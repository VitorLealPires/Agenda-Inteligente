'use client';

import styled from 'styled-components';
import { FormGroup, Label, ErrorText, HelperText } from './input';

const Obrigatorio = styled.span`
  color: var(--erro);
  margin-left: 0.125rem;
`;

// Envolve um input com rótulo, dica e mensagem de erro.
export function Campo({ rotulo, erro, dica, obrigatorio, children, className, htmlFor }) {
  return (
    <FormGroup className={className}>
      {rotulo && (
        <Label htmlFor={htmlFor}>
          {rotulo}
          {obrigatorio && <Obrigatorio aria-hidden="true">*</Obrigatorio>}
        </Label>
      )}
      {children}
      {erro ? <ErrorText>{erro}</ErrorText> : dica && <HelperText>{dica}</HelperText>}
    </FormGroup>
  );
}

export const Caixa = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  cursor: pointer;
  input { width: 1rem; height: 1rem; accent-color: var(--primary); }
`;

export const Fieldset = styled.fieldset`
  border: none;
  padding: 0;
  margin: 0 0 0.5rem;

  legend {
    font-weight: 600;
    font-size: 1rem;
    margin-bottom: 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--border);
    width: 100%;
  }
`;
