*** Settings ***
    Documentation        验证 gateway.dbc 中 DiagMsg.SecurityLevel（安全等级）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DiagMsg.SecurityLevel 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DiagMsg.SecurityLevel（安全等级）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_098] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DiagMsg (0x117)
    [Teardown]    Log    [TC_CAN_098] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DiagMsg.SecurityLevel
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DiagMsg}    ${CAN.Gateway.DiagMsg.SecurityLevel}    >= 0
    Log    CAN.Gateway.DiagMsg.SecurityLevel 断言通过: >= 0

*** Keywords ***
