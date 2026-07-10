*** Settings ***
    Documentation        验证 gateway.dbc 中 DiagMsg.NMState（网络管理状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DiagMsg.NMState 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DiagMsg.NMState（网络管理状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_100] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DiagMsg (0x117)
    [Teardown]    Log    [TC_CAN_100] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DiagMsg.NMState
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DiagMsg}    ${CAN.Gateway.DiagMsg.NMState}    >= 0
    Log    CAN.Gateway.DiagMsg.NMState 断言通过: >= 0

*** Keywords ***
