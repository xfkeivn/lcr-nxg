*** Settings ***
    Documentation        验证 gateway.dbc 中 DiagMsg.DiagSession（诊断会话）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DiagMsg.DiagSession 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DiagMsg.DiagSession（诊断会话）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_097] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DiagMsg (0x117)
    [Teardown]    Log    [TC_CAN_097] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DiagMsg.DiagSession
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DiagMsg}    ${CAN.Gateway.DiagMsg.DiagSession}    >= 0
    Log    CAN.Gateway.DiagMsg.DiagSession 断言通过: >= 0

*** Keywords ***
